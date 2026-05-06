/**
 * Mock OMA Job Data for testing without physical machines.
 * This file contains sample job records and frame trace data
 * that simulate what the National Optronics machines would send/receive.
 */
import { OmaJob } from './protocol';
/**
 * Generate a mock frame trace (R array) simulating tracer output.
 * Real tracer data consists of ~360–720 radius values (one per degree).
 * Here we generate a simplified 36-point trace (every 10 degrees)
 * representing a typical eyeglass frame shape.
 */
/**
 * Generate a realistic 54mm Wayfarer frame trace (52□18-145).
 * Wayfarers are trapezoidal: wider top, narrower bottom, sharp corners.
 * Based on real Ray-Ban Wayfarer 2140 measurements scaled to boxing.
 */
export declare function generateWayfarerTrace(points?: number): number[];
export declare function generateMockTrace(points?: number): number[];
/**
 * Generate a mock edge bevel trace.
 * Similar to frame trace but with bevel offset values.
 */
export declare function generateMockBevelTrace(points?: number): number[];
export declare const SAMPLE_JOBS: OmaJob[];
/**
 * Create a new mock job with given prescription values.
 * This is used when the dashboard user manually inputs a test RX.
 */
export declare function createMockJob(patientName: string, sphere: number, cylinder: number, axis: number, options?: Partial<OmaJob>): OmaJob;
//# sourceMappingURL=mockData.d.ts.map