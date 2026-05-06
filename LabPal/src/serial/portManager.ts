/**
 * Serial Port Manager
 *
 * Manages three concurrent serial connections to National Optronics machines.
 * Supports both real serial ports (via the 'serialport' library) and mock ports
 * that simulate the OMA/VCA handshake protocol for testing without hardware.
 *
 * Each machine connection is managed as an independent async event loop that:
 *   1. Listens for ENQ (0x05) from the machine
 *   2. Replies with ACK (0x06) if a job is available
 *   3. Sends OMA data frame: STX + tag:value lines + ETX + checksum
 *   4. Waits for machine ACK, then sends EOT or next frame
 */

import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as path from 'path';
import {
  ENQ, ACK, NAK, STX, ETX, EOT, CR, LF,
  buildOmaTransmission,
  buildGeneratorBypassFrame,
  parseOmaFrame,
  OmaJob,
  JobStatus,
} from '../oma/protocol';

// ---------- Types ----------

export interface MachineConfig {
  id: string;
  name: string;
  type: 'tracer' | 'generator' | 'edger';
  comPort: string;
  baudRate: number;
  dataBits: number;
  stopBits: number;
  parity: string;
  enabled: boolean;
  mockMode: boolean;
}

export interface SerialLogEntry {
  timestamp: string;
  machineId: string;
  direction: 'incoming' | 'outgoing' | 'system';
  message: string;
  rawHex?: string;
}

export interface PortManagerEvents {
  log: (entry: SerialLogEntry) => void;
  machineConnected: (machineId: string) => void;
  machineDisconnected: (machineId: string) => void;
  jobRequested: (machineId: string, jobId: string) => void;
  error: (machineId: string, error: Error) => void;
}

// ---------- Mock Serial Port (Virtual) ----------

class MockSerialPort extends EventEmitter {
  public readonly path: string;
  public readonly baudRate: number;
  public isOpen: boolean = false;
  private mockInterval: ReturnType<typeof setInterval> | null = null;
  private dataCallback: ((data: Buffer) => void) | null = null;
  private machineType: string;

  constructor(machineType: string, path: string, baudRate: number) {
    super();
    this.machineType = machineType;
    this.path = path;
    this.baudRate = baudRate;
  }

  open(callback?: (err?: Error | null) => void): void {
    this.isOpen = true;
    // Simulate machine behavior: periodically "requests" data via ENQ
    // For tracer: sends ENQ every 15s (simulating a frame trace being sent)
    // For generator/edger: sends ENQ every 10s (ready to receive jobs)
    const interval = this.machineType === 'tracer' ? 15000 : 10000;
    this.mockInterval = setInterval(() => {
      if (this.isOpen && this.dataCallback) {
        const enqBuf = Buffer.from([ENQ]);
        this.dataCallback(enqBuf);
      }
    }, interval);

    if (callback) callback(null);
    this.emit('open');
  }

  write(data: Buffer, callback?: (err?: Error | null) => void): void {
    // Simulate processing delay (50-150ms)
    setTimeout(() => {
      if (callback) callback(null);
      this.emit('data_sent', data);
    }, 50 + Math.random() * 100);
  }

  onData(callback: (data: Buffer) => void): void {
    this.dataCallback = callback;
  }

  close(callback?: (err?: Error | null) => void): void {
    this.isOpen = false;
    if (this.mockInterval) {
      clearInterval(this.mockInterval);
      this.mockInterval = null;
    }
    if (callback) callback(null);
    this.emit('close');
  }
}

// ---------- Real Serial Port (thin wrapper) ----------

class RealSerialPort {
  private port: any; // SerialPort instance
  public readonly path: string;
  public readonly baudRate: number;
  public isOpen: boolean = false;
  private dataCallback: ((data: Buffer) => void) | null = null;

  constructor(path: string, baudRate: number, dataBits: number, stopBits: number, parity: string) {
    this.path = path;
    this.baudRate = baudRate;
    // Dynamic import to avoid crash when serialport is not available
    try {
      const SerialPort = require('serialport');
      this.port = new SerialPort({
        path,
        baudRate,
        dataBits,
        stopBits,
        parity,
        autoOpen: false,
      });
    } catch (e) {
      console.warn(`[WARN] serialport module not available for ${path}, falling back to mock`);
      throw e;
    }
  }

  open(callback?: (err?: Error | null) => void): void {
    this.port.open((err?: Error) => {
      if (err) {
        if (callback) callback(err);
        return;
      }
      this.isOpen = true;
      this.port.on('data', (data: Buffer) => {
        if (this.dataCallback) {
          this.dataCallback(data);
        }
      });
      if (callback) callback(null);
    });
  }

  write(data: Buffer, callback?: (err?: Error | null) => void): void {
    this.port.write(data, callback);
  }

  onData(callback: (data: Buffer) => void): void {
    this.dataCallback = callback;
  }

  close(callback?: (err?: Error | null) => void): void {
    this.port.close(callback);
    this.isOpen = false;
  }
}

// ---------- Port Manager ----------

type LogListener = (entry: SerialLogEntry) => void;

export class PortManager {
  private machines: Map<string, {
    config: MachineConfig;
    port: MockSerialPort | RealSerialPort;
  }> = new Map();

  private jobs: () => OmaJob[];
  private getJobById: (id: string) => OmaJob | undefined;
  private updateJobStatus: (id: string, status: JobStatus) => void;
  private logListeners: LogListener[] = [];
  private logBuffer: SerialLogEntry[] = [];
  private maxLogEntries: number = 1000;

  constructor(
    jobsAccessor: () => OmaJob[],
    getJobById: (id: string) => OmaJob | undefined,
    updateJobStatus: (id: string, status: JobStatus) => void,
  ) {
    this.jobs = jobsAccessor;
    this.getJobById = getJobById;
    this.updateJobStatus = updateJobStatus;
  }

  /** Subscribe to serial port log events */
  onLog(listener: LogListener): void {
    this.logListeners.push(listener);
  }

  /** Get all log entries */
  getLogs(): SerialLogEntry[] {
    return [...this.logBuffer];
  }

  /** Clear log buffer */
  clearLogs(): void {
    this.logBuffer = [];
  }

  /** Add a log entry and notify listeners */
  private addLog(entry: SerialLogEntry): void {
    this.logBuffer.push(entry);
    if (this.logBuffer.length > this.maxLogEntries) {
      this.logBuffer.shift();
    }
    for (const listener of this.logListeners) {
      listener(entry);
    }
  }

  /** Initialize all configured machines */
  async initializeMachines(configs: MachineConfig[]): Promise<void> {
    for (const cfg of configs) {
      await this.addMachine(cfg);
    }
  }

  /** Add and connect a single machine */
  async addMachine(config: MachineConfig): Promise<void> {
    if (this.machines.has(config.id)) {
      throw new Error(`Machine ${config.id} already connected`);
    }

    let port: MockSerialPort | RealSerialPort;

    if (config.mockMode) {
      port = new MockSerialPort(config.type, config.comPort, config.baudRate);
    } else {
      port = new RealSerialPort(config.comPort, config.baudRate, config.dataBits, config.stopBits, config.parity);
    }

    this.machines.set(config.id, { config, port });

    // Wire up data handler
    port.onData((data: Buffer) => this.handleMachineData(config, data));

    // Open port
    port.open((err?: Error | null) => {
      if (err) {
        const entry: SerialLogEntry = {
          timestamp: new Date().toISOString(),
          machineId: config.id,
          direction: 'system',
          message: `Failed to open port ${config.comPort}: ${err.message}`,
        };
        this.addLog(entry);
        return;
      }
      const entry: SerialLogEntry = {
        timestamp: new Date().toISOString(),
        machineId: config.id,
        direction: 'system',
        message: `Connected to ${config.name} on ${config.comPort} (${config.mockMode ? 'MOCK' : 'REAL'})`,
      };
      this.addLog(entry);
    });
  }

  /** Handle incoming data from a machine */
  private handleMachineData(config: MachineConfig, data: Buffer): void {
    if (data.length === 0) return;

    const hex = data.toString('hex').toUpperCase();
    const firstByte = data[0];

    switch (firstByte) {
      case ENQ: {
        this.handleEnq(config);
        this.addLog({
          timestamp: new Date().toISOString(),
          machineId: config.id,
          direction: 'incoming',
          message: `Received ENQ from [${config.name}] -> machine requesting job data`,
          rawHex: hex,
        });
        break;
      }
      case ACK: {
        this.handleAck(config);
        this.addLog({
          timestamp: new Date().toISOString(),
          machineId: config.id,
          direction: 'incoming',
          message: `Received ACK from [${config.name}] -> data accepted`,
          rawHex: hex,
        });
        break;
      }
      case NAK: {
        this.handleNak(config);
        this.addLog({
          timestamp: new Date().toISOString(),
          machineId: config.id,
          direction: 'incoming',
          message: `Received NAK from [${config.name}] -> data rejected, will retry`,
          rawHex: hex,
        });
        break;
      }
      default: {
        // Could be an STX-prefixed frame (tracer sending trace data)
        if (firstByte === STX || data.indexOf(STX) !== -1) {
          this.handleIncomingFrame(config, data);
        } else {
          this.addLog({
            timestamp: new Date().toISOString(),
            machineId: config.id,
            direction: 'incoming',
            message: `Unknown byte from [${config.name}]: 0x${hex}`,
            rawHex: hex,
          });
        }
      }
    }
  }

  /** Handle ENQ: Find next available job and send it */
  private handleEnq(config: MachineConfig): void {
    const port = this.machines.get(config.id)?.port;
    if (!port) return;

    let targetJob: OmaJob | undefined;

    if (config.type === 'generator') {
      // Generator wants surfacing prescription data
      targetJob = this.jobs().find(j => j.status === JobStatus.QUEUED);
    } else if (config.type === 'edger') {
      // Edger wants traced data (after generator has surface data)
      targetJob = this.jobs().find(j =>
        j.status === JobStatus.SENT_TO_GENERATOR ||
        j.status === JobStatus.QUEUED
      );
    } else if (config.type === 'tracer') {
      // Tracer sends data TO us (handled by handleIncomingFrame)
      // Send ACK to acknowledge we're ready
      port.write(Buffer.from([ACK]));
      this.addLog({
        timestamp: new Date().toISOString(),
        machineId: config.id,
        direction: 'outgoing',
        message: `Sent ACK to [${config.name}] -> ready to receive trace data`,
      });
      return;
    }

    if (targetJob) {
      // Send ACK first, then the data frame
      port.write(Buffer.from([ACK]), () => {
        // For finished (stock) lenses, use bypass when sending to generator
        const frames = buildOmaTransmission(targetJob!, config.type === 'generator' ? 'generator' : 'edger');
        for (const frame of frames) {
          port!.write(frame);
        }

        // Update job status - finished lenses skip generator status
        let newStatus: JobStatus;
        if (targetJob!.isFinishedLens) {
          newStatus = JobStatus.FINISHED_NO_SURFACING;
        } else {
          newStatus = config.type === 'generator'
            ? JobStatus.SENT_TO_GENERATOR
            : JobStatus.SENT_TO_EDGER;
        }
        this.updateJobStatus(targetJob!.id, newStatus);

        const bypassTag = targetJob!.isFinishedLens ? ' [BYPASS - STOCK LENS]' : '';
        this.addLog({
          timestamp: new Date().toISOString(),
          machineId: config.id,
          direction: 'outgoing',
          message: `Sent job ${targetJob!.id} (${targetJob!.patientName}) to [${config.name}]${bypassTag}`,

          rawHex: frames.map(f => f.toString('hex').toUpperCase()).join(' '),
        });
      });
    } else {
      // No jobs available - send NAK to tell machine to try again later
      port.write(Buffer.from([NAK]));
      this.addLog({
        timestamp: new Date().toISOString(),
        machineId: config.id,
        direction: 'outgoing',
        message: `Sent NAK to [${config.name}] -> no available jobs`,
      });
    }
  }

  /** Handle ACK from machine (data received successfully) */
  private handleAck(config: MachineConfig): void {
    // Data was received OK - send EOT to end transmission
    const port = this.machines.get(config.id)?.port;
    if (port) {
      port.write(Buffer.from([EOT]));
      this.addLog({
        timestamp: new Date().toISOString(),
        machineId: config.id,
        direction: 'outgoing',
        message: `Sent EOT to [${config.name}] -> transmission complete`,
      });
    }
  }

  /** Handle NAK from machine (data error - could retry) */
  private handleNak(config: MachineConfig): void {
    // In production, would resend the last job
    // For mock, just log it
    this.addLog({
      timestamp: new Date().toISOString(),
      machineId: config.id,
      direction: 'system',
      message: `[${config.name}] reported data error (NAK)`,
    });
  }

  /** Handle incoming OMA data frame (e.g., from tracer) */
  private handleIncomingFrame(config: MachineConfig, data: Buffer): void {
    const result = parseOmaFrame(data);
    if (result.valid && result.lines.length > 0) {
      this.addLog({
        timestamp: new Date().toISOString(),
        machineId: config.id,
        direction: 'incoming',
        message: `Received valid OMA frame from [${config.name}]: ${result.lines.join(' | ')}`,
        rawHex: data.toString('hex').toUpperCase(),
      });

      // Send ACK back to acknowledge receipt
      const port = this.machines.get(config.id)?.port;
      if (port) {
        port.write(Buffer.from([ACK]));
      }
    } else {
      this.addLog({
        timestamp: new Date().toISOString(),
        machineId: config.id,
        direction: 'incoming',
        message: `Received invalid/corrupt frame from [${config.name}]`,
        rawHex: data.toString('hex').toUpperCase(),
      });
    }
  }

  /** Disconnect a machine */
  async disconnectMachine(machineId: string): Promise<void> {
    const entry = this.machines.get(machineId);
    if (!entry) return;

    return new Promise((resolve) => {
      entry.port.close(() => {
        this.machines.delete(machineId);
        this.addLog({
          timestamp: new Date().toISOString(),
          machineId,
          direction: 'system',
          message: `Disconnected ${entry.config.name}`,
        });
        resolve();
      });
    });
  }

  /** Disconnect all machines */
  async disconnectAll(): Promise<void> {
    const machineIds = Array.from(this.machines.keys());
    await Promise.all(machineIds.map(id => this.disconnectMachine(id)));
  }

  /** Get machine statuses */
  getMachineStatuses(): Array<{ id: string; name: string; type: string; connected: boolean; mockMode: boolean }> {
    return Array.from(this.machines.entries()).map(([id, entry]) => ({
      id,
      name: entry.config.name,
      type: entry.config.type,
      connected: entry.port.isOpen,
      mockMode: entry.config.mockMode,
    }));
  }
}