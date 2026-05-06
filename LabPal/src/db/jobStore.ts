/**
 * In-Memory Job Store
 *
 * Simple in-memory database for managing LabPal jobs.
 * Supports CRUD operations and status tracking for the OMA workflow.
 * Also supports storing calculated surfacing values for generator delivery.
 */

import { OmaJob, JobStatus } from '../oma/protocol';
import { SAMPLE_JOBS, createMockJob } from '../oma/mockData';

export class JobStore {
  private jobs: Map<string, OmaJob> = new Map();
  private static instance: JobStore;

  constructor(seedWithSamples: boolean = true) {
    if (seedWithSamples) {
      for (const job of SAMPLE_JOBS) {
        const now = new Date().toISOString();
        this.jobs.set(job.id, { ...job, createdAt: now, updatedAt: now });
      }
    }
  }

  /** Get singleton instance */
  static getInstance(): JobStore {
    if (!JobStore.instance) {
      JobStore.instance = new JobStore(true);
    }
    return JobStore.instance;
  }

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
  }): OmaJob {
    const job = createMockJob(
      jobData.patientName,
      jobData.sphere,
      jobData.cylinder,
      jobData.axis,
      {
        prism: jobData.prism,
        base: jobData.base,
        add: jobData.add,
        segHeight: jobData.segHeight,
        lensMaterial: jobData.lensMaterial,
        frameA: jobData.frameA,
        frameB: jobData.frameB,
        dbl: jobData.dbl,
      }
    );
    this.jobs.set(job.id, job);
    return job;
  }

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
  }): OmaJob {
    const now = new Date().toISOString();
    const job: OmaJob = {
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
      status: JobStatus.FINISHED_NO_SURFACING,
      createdAt: now,
      updatedAt: now,
    };
    this.jobs.set(job.id, job);
    return job;
  }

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
  }): OmaJob {
    const now = new Date().toISOString();
    const job: OmaJob = {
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
      status: JobStatus.CALCULATED,
      createdAt: now,
      updatedAt: now,
      traceData: undefined,
    };
    this.jobs.set(job.id, job);
    return job;
  }

  /** Get all jobs, optionally filtered by status */
  getAll(status?: JobStatus): OmaJob[] {
    const allJobs = Array.from(this.jobs.values());
    if (status !== undefined) {
      return allJobs.filter(j => j.status === status);
    }
    // Sort by creation date, newest first
    return allJobs.sort((a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  /** Get a single job by ID */
  getById(id: string): OmaJob | undefined {
    return this.jobs.get(id);
  }

  /** Get a job's OMA data packet (used by machine endpoint) */
  getOmaPacket(id: string): { job: OmaJob; packet: string } | undefined {
    const job = this.jobs.get(id);
    if (!job) return undefined;

    const { buildOmaFrame, jobToOmaLines } = require('../oma/protocol');
    const lines = jobToOmaLines(job);
    const frame = buildOmaFrame(lines);
    return {
      job,
      packet: frame.toString('hex').toUpperCase(),
    };
  }

  /** Store trace data on an existing job */
  updateTrace(id: string, traceData: number[], traceFormat?: string): OmaJob | undefined {
    const job = this.jobs.get(id);
    if (!job) return undefined;
    job.traceData = traceData;
    if (traceFormat) job.traceFormat = traceFormat;
    job.updatedAt = new Date().toISOString();
    this.jobs.set(id, job);
    return job;
  }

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
  }): OmaJob | undefined {
    const job = this.jobs.get(id);
    if (!job) return undefined;

    job.lensCurveSpherical = calcData.lensCurveSpherical;
    job.lensCurveCylinder = calcData.lensCurveCylinder;
    job.lensCurveAxis = calcData.lensCurveAxis;
    if (calcData.lensMaterial) job.lensMaterial = calcData.lensMaterial;
    if (calcData.materialIndex !== undefined) job.materialIndex = calcData.materialIndex;
    if (calcData.toolIndex !== undefined) job.toolIndex = calcData.toolIndex;
    if (calcData.nominalBaseCurve !== undefined) job.nominalBaseCurve = calcData.nominalBaseCurve;
    if (calcData.trueBaseCurve !== undefined) job.trueBaseCurve = calcData.trueBaseCurve;
    if (calcData.centerThickness !== undefined) job.centerThickness = calcData.centerThickness;
    job.status = JobStatus.CALCULATED;
    job.updatedAt = new Date().toISOString();
    this.jobs.set(id, job);
    return job;
  }

  /** Update job status */
  updateStatus(id: string, status: JobStatus): OmaJob | undefined {
    const job = this.jobs.get(id);
    if (!job) return undefined;

    job.status = status;
    job.updatedAt = new Date().toISOString();
    this.jobs.set(id, job);
    return job;
  }

  /** Delete a job */
  delete(id: string): boolean {
    return this.jobs.delete(id);
  }

  /** Get total count */
  count(): number {
    return this.jobs.size;
  }

  /** Get queue statistics */
  getStats(): {
    total: number;
    queued: number;
    calculated: number;
    sentToGenerator: number;
    sentToEdger: number;
    completed: number;
    failed: number;
  } {
    const all = Array.from(this.jobs.values());
    return {
      total: all.length,
      queued: all.filter(j => j.status === JobStatus.QUEUED).length,
      calculated: all.filter(j => j.status === JobStatus.CALCULATED).length,
      sentToGenerator: all.filter(j => j.status === JobStatus.SENT_TO_GENERATOR).length,
      sentToEdger: all.filter(j => j.status === JobStatus.SENT_TO_EDGER).length,
      completed: all.filter(j => j.status === JobStatus.COMPLETED).length,
      failed: all.filter(j => j.status === JobStatus.FAILED).length,
    };
  }
}