"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.PortManager = void 0;
const events_1 = require("events");
const protocol_1 = require("../oma/protocol");
// ---------- Mock Serial Port (Virtual) ----------
class MockSerialPort extends events_1.EventEmitter {
    constructor(machineType, path, baudRate) {
        super();
        this.isOpen = false;
        this.mockInterval = null;
        this.dataCallback = null;
        this.machineType = machineType;
        this.path = path;
        this.baudRate = baudRate;
    }
    open(callback) {
        this.isOpen = true;
        // Simulate machine behavior: periodically "requests" data via ENQ
        // For tracer: sends ENQ every 15s (simulating a frame trace being sent)
        // For generator/edger: sends ENQ every 10s (ready to receive jobs)
        const interval = this.machineType === 'tracer' ? 15000 : 10000;
        this.mockInterval = setInterval(() => {
            if (this.isOpen && this.dataCallback) {
                const enqBuf = Buffer.from([protocol_1.ENQ]);
                this.dataCallback(enqBuf);
            }
        }, interval);
        if (callback)
            callback(null);
        this.emit('open');
    }
    write(data, callback) {
        // Simulate processing delay (50-150ms)
        setTimeout(() => {
            if (callback)
                callback(null);
            this.emit('data_sent', data);
        }, 50 + Math.random() * 100);
    }
    onData(callback) {
        this.dataCallback = callback;
    }
    close(callback) {
        this.isOpen = false;
        if (this.mockInterval) {
            clearInterval(this.mockInterval);
            this.mockInterval = null;
        }
        if (callback)
            callback(null);
        this.emit('close');
    }
}
// ---------- Real Serial Port (thin wrapper) ----------
class RealSerialPort {
    constructor(path, baudRate, dataBits, stopBits, parity) {
        this.isOpen = false;
        this.dataCallback = null;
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
        }
        catch (e) {
            console.warn(`[WARN] serialport module not available for ${path}, falling back to mock`);
            throw e;
        }
    }
    open(callback) {
        this.port.open((err) => {
            if (err) {
                if (callback)
                    callback(err);
                return;
            }
            this.isOpen = true;
            this.port.on('data', (data) => {
                if (this.dataCallback) {
                    this.dataCallback(data);
                }
            });
            if (callback)
                callback(null);
        });
    }
    write(data, callback) {
        this.port.write(data, callback);
    }
    onData(callback) {
        this.dataCallback = callback;
    }
    close(callback) {
        this.port.close(callback);
        this.isOpen = false;
    }
}
class PortManager {
    constructor(jobsAccessor, getJobById, updateJobStatus) {
        this.machines = new Map();
        this.logListeners = [];
        this.logBuffer = [];
        this.maxLogEntries = 1000;
        this.jobs = jobsAccessor;
        this.getJobById = getJobById;
        this.updateJobStatus = updateJobStatus;
    }
    /** Subscribe to serial port log events */
    onLog(listener) {
        this.logListeners.push(listener);
    }
    /** Get all log entries */
    getLogs() {
        return [...this.logBuffer];
    }
    /** Clear log buffer */
    clearLogs() {
        this.logBuffer = [];
    }
    /** Add a log entry and notify listeners */
    addLog(entry) {
        this.logBuffer.push(entry);
        if (this.logBuffer.length > this.maxLogEntries) {
            this.logBuffer.shift();
        }
        for (const listener of this.logListeners) {
            listener(entry);
        }
    }
    /** Initialize all configured machines */
    async initializeMachines(configs) {
        for (const cfg of configs) {
            await this.addMachine(cfg);
        }
    }
    /** Add and connect a single machine */
    async addMachine(config) {
        if (this.machines.has(config.id)) {
            throw new Error(`Machine ${config.id} already connected`);
        }
        let port;
        if (config.mockMode) {
            port = new MockSerialPort(config.type, config.comPort, config.baudRate);
        }
        else {
            port = new RealSerialPort(config.comPort, config.baudRate, config.dataBits, config.stopBits, config.parity);
        }
        this.machines.set(config.id, { config, port });
        // Wire up data handler
        port.onData((data) => this.handleMachineData(config, data));
        // Open port
        port.open((err) => {
            if (err) {
                const entry = {
                    timestamp: new Date().toISOString(),
                    machineId: config.id,
                    direction: 'system',
                    message: `Failed to open port ${config.comPort}: ${err.message}`,
                };
                this.addLog(entry);
                return;
            }
            const entry = {
                timestamp: new Date().toISOString(),
                machineId: config.id,
                direction: 'system',
                message: `Connected to ${config.name} on ${config.comPort} (${config.mockMode ? 'MOCK' : 'REAL'})`,
            };
            this.addLog(entry);
        });
    }
    /** Handle incoming data from a machine */
    handleMachineData(config, data) {
        if (data.length === 0)
            return;
        const hex = data.toString('hex').toUpperCase();
        const firstByte = data[0];
        switch (firstByte) {
            case protocol_1.ENQ: {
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
            case protocol_1.ACK: {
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
            case protocol_1.NAK: {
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
                if (firstByte === protocol_1.STX || data.indexOf(protocol_1.STX) !== -1) {
                    this.handleIncomingFrame(config, data);
                }
                else {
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
    handleEnq(config) {
        const port = this.machines.get(config.id)?.port;
        if (!port)
            return;
        let targetJob;
        if (config.type === 'generator') {
            // Generator wants surfacing prescription data
            targetJob = this.jobs().find(j => j.status === protocol_1.JobStatus.QUEUED);
        }
        else if (config.type === 'edger') {
            // Edger wants traced data (after generator has surface data)
            targetJob = this.jobs().find(j => j.status === protocol_1.JobStatus.SENT_TO_GENERATOR ||
                j.status === protocol_1.JobStatus.QUEUED);
        }
        else if (config.type === 'tracer') {
            // Tracer sends data TO us (handled by handleIncomingFrame)
            // Send ACK to acknowledge we're ready
            port.write(Buffer.from([protocol_1.ACK]));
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
            port.write(Buffer.from([protocol_1.ACK]), () => {
                // For finished (stock) lenses, use bypass when sending to generator
                const frames = (0, protocol_1.buildOmaTransmission)(targetJob, config.type === 'generator' ? 'generator' : 'edger');
                for (const frame of frames) {
                    port.write(frame);
                }
                // Update job status - finished lenses skip generator status
                let newStatus;
                if (targetJob.isFinishedLens) {
                    newStatus = protocol_1.JobStatus.FINISHED_NO_SURFACING;
                }
                else {
                    newStatus = config.type === 'generator'
                        ? protocol_1.JobStatus.SENT_TO_GENERATOR
                        : protocol_1.JobStatus.SENT_TO_EDGER;
                }
                this.updateJobStatus(targetJob.id, newStatus);
                const bypassTag = targetJob.isFinishedLens ? ' [BYPASS - STOCK LENS]' : '';
                this.addLog({
                    timestamp: new Date().toISOString(),
                    machineId: config.id,
                    direction: 'outgoing',
                    message: `Sent job ${targetJob.id} (${targetJob.patientName}) to [${config.name}]${bypassTag}`,
                    rawHex: frames.map(f => f.toString('hex').toUpperCase()).join(' '),
                });
            });
        }
        else {
            // No jobs available - send NAK to tell machine to try again later
            port.write(Buffer.from([protocol_1.NAK]));
            this.addLog({
                timestamp: new Date().toISOString(),
                machineId: config.id,
                direction: 'outgoing',
                message: `Sent NAK to [${config.name}] -> no available jobs`,
            });
        }
    }
    /** Handle ACK from machine (data received successfully) */
    handleAck(config) {
        // Data was received OK - send EOT to end transmission
        const port = this.machines.get(config.id)?.port;
        if (port) {
            port.write(Buffer.from([protocol_1.EOT]));
            this.addLog({
                timestamp: new Date().toISOString(),
                machineId: config.id,
                direction: 'outgoing',
                message: `Sent EOT to [${config.name}] -> transmission complete`,
            });
        }
    }
    /** Handle NAK from machine (data error - could retry) */
    handleNak(config) {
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
    handleIncomingFrame(config, data) {
        const result = (0, protocol_1.parseOmaFrame)(data);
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
                port.write(Buffer.from([protocol_1.ACK]));
            }
        }
        else {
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
    async disconnectMachine(machineId) {
        const entry = this.machines.get(machineId);
        if (!entry)
            return;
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
    async disconnectAll() {
        const machineIds = Array.from(this.machines.keys());
        await Promise.all(machineIds.map(id => this.disconnectMachine(id)));
    }
    /** Get machine statuses */
    getMachineStatuses() {
        return Array.from(this.machines.entries()).map(([id, entry]) => ({
            id,
            name: entry.config.name,
            type: entry.config.type,
            connected: entry.port.isOpen,
            mockMode: entry.config.mockMode,
        }));
    }
}
exports.PortManager = PortManager;
//# sourceMappingURL=portManager.js.map