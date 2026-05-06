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
import { OmaJob, JobStatus } from '../oma/protocol';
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
type LogListener = (entry: SerialLogEntry) => void;
export declare class PortManager {
    private machines;
    private jobs;
    private getJobById;
    private updateJobStatus;
    private logListeners;
    private logBuffer;
    private maxLogEntries;
    constructor(jobsAccessor: () => OmaJob[], getJobById: (id: string) => OmaJob | undefined, updateJobStatus: (id: string, status: JobStatus) => void);
    /** Subscribe to serial port log events */
    onLog(listener: LogListener): void;
    /** Get all log entries */
    getLogs(): SerialLogEntry[];
    /** Clear log buffer */
    clearLogs(): void;
    /** Add a log entry and notify listeners */
    private addLog;
    /** Initialize all configured machines */
    initializeMachines(configs: MachineConfig[]): Promise<void>;
    /** Add and connect a single machine */
    addMachine(config: MachineConfig): Promise<void>;
    /** Handle incoming data from a machine */
    private handleMachineData;
    /** Handle ENQ: Find next available job and send it */
    private handleEnq;
    /** Handle ACK from machine (data received successfully) */
    private handleAck;
    /** Handle NAK from machine (data error - could retry) */
    private handleNak;
    /** Handle incoming OMA data frame (e.g., from tracer) */
    private handleIncomingFrame;
    /** Disconnect a machine */
    disconnectMachine(machineId: string): Promise<void>;
    /** Disconnect all machines */
    disconnectAll(): Promise<void>;
    /** Get machine statuses */
    getMachineStatuses(): Array<{
        id: string;
        name: string;
        type: string;
        connected: boolean;
        mockMode: boolean;
    }>;
}
export {};
//# sourceMappingURL=portManager.d.ts.map