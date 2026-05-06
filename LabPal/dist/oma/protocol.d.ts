/**
 * OMA/VCA (Data Communication Standard) Protocol Constants & Helpers
 *
 * The OMA DCS protocol is a master/slave handshake protocol over RS-232.
 * Flow:
 *   1. Machine (Master) sends ENQ (0x05) to request data
 *   2. Host (Server) responds with ACK (0x06) if ready
 *   3. Host sends data framed with STX (0x02) ... ETX (0x03)
 *   4. Machine responds with ACK (0x06) if data received OK, or NAK (0x15) if error
 *   5. Host sends EOT (0x04) if no more data, or repeats from step 1
 *
 * Data frames use standard OMA text tags: JOB, SPH, CYL, AX, etc.
 * Each line is a tag:value pair, terminated by CR+LF (0x0D 0x0A).
 */
export declare const ENQ = 5;
export declare const ACK = 6;
export declare const NAK = 21;
export declare const STX = 2;
export declare const ETX = 3;
export declare const EOT = 4;
export declare const LF = 10;
export declare const CR = 13;
export declare const CRLF: Buffer<ArrayBuffer>;
export declare const OMA_TAGS: {
    readonly JOB: "JOB";
    readonly PATNAME: "PATNAME";
    readonly SPH: "SPH";
    readonly CYL: "CYL";
    readonly AX: "AX";
    readonly PRISM: "PRISM";
    readonly BASE: "BASE";
    readonly ADD: "ADD";
    readonly SEGHT: "SEGHT";
    readonly OC: "OC";
    readonly FITTING: "FITTING";
    readonly A: "A";
    readonly B: "B";
    readonly DBL: "DBL";
    readonly ED: "ED";
    readonly TRCFMT: "TRCFMT";
    readonly R: "R";
    readonly LENS: "LENS";
    readonly GRIND: "GRIND";
    readonly BEVEL: "BEVEL";
    readonly EDGE: "EDGE";
    readonly DATE: "DATE";
    readonly TIME: "TIME";
    readonly LCS: "LCS";
    readonly LCC: "LCC";
    readonly LCA: "LCA";
    readonly BC: "BC";
    readonly CT: "CT";
    readonly ET: "ET";
    readonly MATL: "MATL";
    readonly TOOL: "TOOL";
    readonly STATUS: "STATUS";
    readonly MSG: "MSG";
};
export type OmaTag = typeof OMA_TAGS[keyof typeof OMA_TAGS];
export declare enum OmaPacketType {
    JOB_CREATE = "JOB_CREATE",
    TRACE_DATA = "TRACE_DATA",
    LENS_SURFACE = "LENS_SURFACE",
    BEVEL_DATA = "BEVEL_DATA"
}
export interface OmaJob {
    id: string;
    patientName: string;
    sphere: number;
    cylinder: number;
    axis: number;
    prism?: number;
    base?: string;
    add?: number;
    segHeight?: number;
    oc?: number;
    fittingHeight?: number;
    frameA?: number;
    frameB?: number;
    dbl?: number;
    ed?: number;
    lensMaterial?: string;
    materialIndex?: number;
    toolIndex?: number;
    grindType?: string;
    bevelType?: string;
    edgeType?: string;
    traceFormat?: string;
    traceData?: number[];
    /** Calculated surfacing values for generator */
    lensCurveSpherical?: number;
    lensCurveCylinder?: number;
    lensCurveAxis?: number;
    nominalBaseCurve?: number;
    trueBaseCurve?: number;
    centerThickness?: number;
    /** Finished (stock) lens flag - bypasses generator */
    isFinishedLens?: boolean;
    status: JobStatus;
    createdAt: string;
    updatedAt: string;
}
export declare enum JobStatus {
    QUEUED = "queued",
    CALCULATED = "calculated",
    SENT_TO_GENERATOR = "sent_to_generator",
    SENT_TO_EDGER = "sent_to_edger",
    COMPLETED = "completed",
    FAILED = "failed",
    FINISHED_NO_SURFACING = "finished_no_surfacing"
}
/**
 * Build an OMA data frame as a Buffer.
 * Frame format: STX <tag:value lines> ETX <checksum>
 * The checksum is a simple XOR of all bytes between STX and ETX (exclusive).
 */
export declare function buildOmaFrame(lines: string[]): Buffer;
/**
 * Build a "bypass" OMA frame — sent to the generator when a finished lens
 * job requires no surfacing. The generator should skip this job.
 */
export declare function buildGeneratorBypassFrame(job: OmaJob): Buffer;
/**
 * Parse an OMA data frame from a Buffer.
 * Returns the parsed lines and validated checksum.
 */
export declare function parseOmaFrame(data: Buffer): {
    lines: string[];
    valid: boolean;
};
/**
 * Parse OMA tag:value lines into a key-value map.
 */
export declare function parseOmaLines(lines: string[]): Record<string, string>;
/**
 * Convert a job object into OMA tag:value lines.
 * Includes calculated surfacing values when available.
 * For finished (stock) lenses, surfacing tags are excluded.
 */
export declare function jobToOmaLines(job: OmaJob): string[];
/**
 * Build a complete OMA data transmission sequence for a job.
 * For finished lenses destined for the generator, sends a bypass frame instead.
 */
export declare function buildOmaTransmission(job: OmaJob, targetMachine?: 'generator' | 'edger'): Buffer[];
//# sourceMappingURL=protocol.d.ts.map