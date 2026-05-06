"use strict";
/**
 * In-Memory Job Store
 *
 * Simple in-memory database for managing LabPal jobs.
 * Supports CRUD operations and status tracking for the OMA workflow.
 * Also supports storing calculated surfacing values for generator delivery.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.JobStore = void 0;
const protocol_1 = require("../oma/protocol");
const mockData_1 = require("../oma/mockData");
class JobStore {
    constructor(seedWithSamples = true) {
        this.jobs = new Map();
        if (seedWithSamples) {
            for (const job of mockData_1.SAMPLE_JOBS) {
                const now = new Date().toISOString();
                this.jobs.set(job.id, { ...job, createdAt: now, updatedAt: now });
            }
        }
    }
    /** Get singleton instance */
    static getInstance() {
        if (!JobStore.instance) {
            JobStore.instance = new JobStore(true);
        }
        return JobStore.instance;
    }
    /** Create a new job */
    create(jobData) {
        const job = (0, mockData_1.createMockJob)(jobData.patientName, jobData.sphere, jobData.cylinder, jobData.axis, {
            prism: jobData.prism,
            base: jobData.base,
            add: jobData.add,
            segHeight: jobData.segHeight,
            lensMaterial: jobData.lensMaterial,
            frameA: jobData.frameA,
            frameB: jobData.frameB,
            dbl: jobData.dbl,
        });
        this.jobs.set(job.id, job);
        return job;
    }
    /** Create a finished (stock) lens job - no surfacing calculation needed */
    createFinishedLens(data) {
        const now = new Date().toISOString();
        const job = {
            id: data.id,
            patientName: data.patientName,
            sphere: data.sphere,
            cylinder: data.cylinder,
            axis: data.axis,
            add: data.add,
            lensMaterial: data.lensMaterial,
            frameA: data.frameA,
            frameB: data.frameB,
            dbl: data.dbl,
            ed: data.ed,
            traceData: data.traceData,
            isFinishedLens: true,
            status: protocol_1.JobStatus.FINISHED_NO_SURFACING,
            createdAt: now,
            updatedAt: now,
        };
        this.jobs.set(job.id, job);
        return job;
    }
    /** Create a fully calculated job with surfacing values */
    createCalculated(data) {
        const now = new Date().toISOString();
        const job = {
            id: data.id,
            patientName: data.patientName,
            sphere: data.sphere,
            cylinder: data.cylinder,
            axis: data.axis,
            add: data.add,
            lensMaterial: data.lensMaterial,
            materialIndex: data.materialIndex,
            toolIndex: data.toolIndex,
            nominalBaseCurve: data.nominalBaseCurve,
            trueBaseCurve: data.trueBaseCurve,
            centerThickness: data.centerThickness,
            lensCurveSpherical: data.lensCurveSpherical,
            lensCurveCylinder: data.lensCurveCylinder,
            lensCurveAxis: data.lensCurveAxis,
            status: protocol_1.JobStatus.CALCULATED,
            createdAt: now,
            updatedAt: now,
            traceData: undefined,
        };
        this.jobs.set(job.id, job);
        return job;
    }
    /** Get all jobs, optionally filtered by status */
    getAll(status) {
        const allJobs = Array.from(this.jobs.values());
        if (status !== undefined) {
            return allJobs.filter(j => j.status === status);
        }
        // Sort by creation date, newest first
        return allJobs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    /** Get a single job by ID */
    getById(id) {
        return this.jobs.get(id);
    }
    /** Get a job's OMA data packet (used by machine endpoint) */
    getOmaPacket(id) {
        const job = this.jobs.get(id);
        if (!job)
            return undefined;
        const { buildOmaFrame, jobToOmaLines } = require('../oma/protocol');
        const lines = jobToOmaLines(job);
        const frame = buildOmaFrame(lines);
        return {
            job,
            packet: frame.toString('hex').toUpperCase(),
        };
    }
    /** Store trace data on an existing job */
    updateTrace(id, traceData, traceFormat) {
        const job = this.jobs.get(id);
        if (!job)
            return undefined;
        job.traceData = traceData;
        if (traceFormat)
            job.traceFormat = traceFormat;
        job.updatedAt = new Date().toISOString();
        this.jobs.set(id, job);
        return job;
    }
    /** Update a job with calculated surfacing values */
    updateCalculation(id, calcData) {
        const job = this.jobs.get(id);
        if (!job)
            return undefined;
        job.lensCurveSpherical = calcData.lensCurveSpherical;
        job.lensCurveCylinder = calcData.lensCurveCylinder;
        job.lensCurveAxis = calcData.lensCurveAxis;
        if (calcData.lensMaterial)
            job.lensMaterial = calcData.lensMaterial;
        if (calcData.materialIndex !== undefined)
            job.materialIndex = calcData.materialIndex;
        if (calcData.toolIndex !== undefined)
            job.toolIndex = calcData.toolIndex;
        if (calcData.nominalBaseCurve !== undefined)
            job.nominalBaseCurve = calcData.nominalBaseCurve;
        if (calcData.trueBaseCurve !== undefined)
            job.trueBaseCurve = calcData.trueBaseCurve;
        if (calcData.centerThickness !== undefined)
            job.centerThickness = calcData.centerThickness;
        job.status = protocol_1.JobStatus.CALCULATED;
        job.updatedAt = new Date().toISOString();
        this.jobs.set(id, job);
        return job;
    }
    /** Update job status */
    updateStatus(id, status) {
        const job = this.jobs.get(id);
        if (!job)
            return undefined;
        job.status = status;
        job.updatedAt = new Date().toISOString();
        this.jobs.set(id, job);
        return job;
    }
    /** Delete a job */
    delete(id) {
        return this.jobs.delete(id);
    }
    /** Get total count */
    count() {
        return this.jobs.size;
    }
    /** Get queue statistics */
    getStats() {
        const all = Array.from(this.jobs.values());
        return {
            total: all.length,
            queued: all.filter(j => j.status === protocol_1.JobStatus.QUEUED).length,
            calculated: all.filter(j => j.status === protocol_1.JobStatus.CALCULATED).length,
            sentToGenerator: all.filter(j => j.status === protocol_1.JobStatus.SENT_TO_GENERATOR).length,
            sentToEdger: all.filter(j => j.status === protocol_1.JobStatus.SENT_TO_EDGER).length,
            completed: all.filter(j => j.status === protocol_1.JobStatus.COMPLETED).length,
            failed: all.filter(j => j.status === protocol_1.JobStatus.FAILED).length,
        };
    }
}
exports.JobStore = JobStore;
//# sourceMappingURL=jobStore.js.map