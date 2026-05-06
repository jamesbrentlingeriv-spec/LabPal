/**
 * In-Memory Job Store
 *
 * Simple in-memory database for managing LabPal jobs.
 * Supports CRUD operations and status tracking for the OMA workflow.
 * Also supports storing calculated surfacing values for generator delivery.
 */
import { OmaJob, JobStatus } from '../oma/protocol';
export declare class JobStore {
    private jobs;
    private static instance;
    constructor(seedWithSamples?: boolean);
    /** Get singleton instance */
    static getInstance(): JobStore;
    /** Create a new job */
    create(jobData: {
        patientName: string;
        sphere: number;
        cylinder: number;
        axis: number;
        prism?: number;
        base?: string;
        add?: number;
        segHeight?: number;
        lensMaterial?: string;
        frameA?: number;
        frameB?: number;
        dbl?: number;
    }): OmaJob;
    /** Create a finished (stock) lens job - no surfacing calculation needed */
    createFinishedLens(data: {
        id: string;
        patientName: string;
        sphere: number;
        cylinder: number;
        axis: number;
        add?: number;
        lensMaterial?: string;
        frameA?: number;
        frameB?: number;
        dbl?: number;
        ed?: number;
        traceData?: number[];
    }): OmaJob;
    /** Create a fully calculated job with surfacing values */
    createCalculated(data: {
        id: string;
        patientName: string;
        sphere: number;
        cylinder: number;
        axis: number;
        add?: number;
        lensMaterial?: string;
        materialIndex?: number;
        toolIndex?: number;
        nominalBaseCurve?: number;
        trueBaseCurve?: number;
        centerThickness?: number;
        lensCurveSpherical?: number;
        lensCurveCylinder?: number;
        lensCurveAxis?: number;
    }): OmaJob;
    /** Get all jobs, optionally filtered by status */
    getAll(status?: JobStatus): OmaJob[];
    /** Get a single job by ID */
    getById(id: string): OmaJob | undefined;
    /** Get a job's OMA data packet (used by machine endpoint) */
    getOmaPacket(id: string): {
        job: OmaJob;
        packet: string;
    } | undefined;
    /** Store trace data on an existing job */
    updateTrace(id: string, traceData: number[], traceFormat?: string): OmaJob | undefined;
    /** Update a job with calculated surfacing values */
    updateCalculation(id: string, calcData: {
        lensCurveSpherical: number;
        lensCurveCylinder: number;
        lensCurveAxis: number;
        lensMaterial?: string;
        materialIndex?: number;
        toolIndex?: number;
        nominalBaseCurve?: number;
        trueBaseCurve?: number;
        centerThickness?: number;
    }): OmaJob | undefined;
    /** Update job status */
    updateStatus(id: string, status: JobStatus): OmaJob | undefined;
    /** Delete a job */
    delete(id: string): boolean;
    /** Get total count */
    count(): number;
    /** Get queue statistics */
    getStats(): {
        total: number;
        queued: number;
        calculated: number;
        sentToGenerator: number;
        sentToEdger: number;
        completed: number;
        failed: number;
    };
}
//# sourceMappingURL=jobStore.d.ts.map