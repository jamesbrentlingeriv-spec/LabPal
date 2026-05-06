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

// ---------- Control Characters ----------
export const ENQ = 0x05;  // Enquiry - machine requests data
export const ACK = 0x06;  // Acknowledge - ready to receive / received OK
export const NAK = 0x15;  // Negative Acknowledge - error
export const STX = 0x02;  // Start of Text - begins data frame
export const ETX = 0x03;  // End of Text - ends data frame
export const EOT = 0x04;  // End of Transmission - no more data
export const LF  = 0x0A;  // Line Feed
export const CR  = 0x0D;  // Carriage Return

export const CRLF = Buffer.from([CR, LF]);

// ---------- OMA Tag Constants ----------
export const OMA_TAGS = {
  JOB:      'JOB',      // Job ID / Work Order
  PATNAME:  'PATNAME',  // Patient name
  SPH:      'SPH',      // Sphere power
  CYL:      'CYL',      // Cylinder power
  AX:       'AX',       // Axis
  PRISM:    'PRISM',    // Prism
  BASE:     'BASE',     // Prism base direction
  ADD:      'ADD',      // Add power
  SEGHT:    'SEGHT',    // Segment height
  OC:       'OC',       // Optical center
  FITTING:  'FITTING',  // Fitting height
  A:        'A',        // Frame A dimension
  B:        'B',        // Frame B dimension
  DBL:      'DBL',      // Distance Between Lenses
  ED:       'ED',       // Effective Diameter
  TRCFMT:   'TRCFMT',   // Trace format indicator
  R:        'R',        // Radius array (trace data points)
  LENS:     'LENS',     // Lens type / material
  GRIND:    'GRIND',    // Grind type (plano, sphere, toric, etc.)
  BEVEL:    'BEVEL',    // Bevel type
  EDGE:     'EDGE',     // Edge type (standard, thin, etc.)
  DATE:     'DATE',     // Date
  TIME:     'TIME',     // Time
  LCS:      'LCS',      // Lens Curve Spherical (base tool curve)
  LCC:      'LCC',      // Lens Curve Cylinder (cross tool curve)
  LCA:      'LCA',      // Lens Curve Axis (generator cylinder axis)
  BC:       'BC',       // Base Curve (nominal front curve)
  CT:       'CT',       // Center Thickness
  ET:       'ET',       // Edge Thickness
  MATL:     'MATL',     // Material refractive index
  TOOL:     'TOOL',     // Tooling index
  STATUS:   'STATUS',   // Job status code (for machine communication)
  MSG:      'MSG',      // Message / reason
} as const;

export type OmaTag = typeof OMA_TAGS[keyof typeof OMA_TAGS];

// ---------- OMA Packet Types ----------
export enum OmaPacketType {
  JOB_CREATE = 'JOB_CREATE',
  TRACE_DATA = 'TRACE_DATA',
  LENS_SURFACE = 'LENS_SURFACE',
  BEVEL_DATA = 'BEVEL_DATA',
}

// ---------- Data Structures ----------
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
  lensCurveSpherical?: number;    // LCS - calculated base tool curve
  lensCurveCylinder?: number;     // LCC - calculated cross tool curve
  lensCurveAxis?: number;         // LCA - generator cylinder axis
  nominalBaseCurve?: number;      // BC_nom
  trueBaseCurve?: number;         // BC_true
  centerThickness?: number;       // CT
  /** Finished (stock) lens flag - bypasses generator */
  isFinishedLens?: boolean;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
}

export enum JobStatus {
  QUEUED = 'queued',
  CALCULATED = 'calculated',
  SENT_TO_GENERATOR = 'sent_to_generator',
  SENT_TO_EDGER = 'sent_to_edger',
  COMPLETED = 'completed',
  FAILED = 'failed',
  FINISHED_NO_SURFACING = 'finished_no_surfacing',
}

// ---------- Protocol Helpers ----------

/**
 * Build an OMA data frame as a Buffer.
 * Frame format: STX <tag:value lines> ETX <checksum>
 * The checksum is a simple XOR of all bytes between STX and ETX (exclusive).
 */
export function buildOmaFrame(lines: string[]): Buffer {
  const payload = lines.join('\r\n') + '\r\n';
  const payloadBuf = Buffer.from(payload, 'ascii');
  const frame = Buffer.alloc(2 + payloadBuf.length + 2); // STX + payload + ETX + checksum placeholder

  frame[0] = STX;
  payloadBuf.copy(frame, 1);
  frame[1 + payloadBuf.length] = ETX;

  // Compute simple XOR checksum (XOR of all bytes between STX and ETX)
  let checksum = 0;
  for (let i = 1; i < 1 + payloadBuf.length; i++) {
    checksum ^= frame[i];
  }
  frame[1 + payloadBuf.length + 1] = checksum & 0x7F; // 7-bit checksum per spec

  return frame;
}

/**
 * Build a "bypass" OMA frame — sent to the generator when a finished lens
 * job requires no surfacing. The generator should skip this job.
 */
export function buildGeneratorBypassFrame(job: OmaJob): Buffer {
  const lines = [
    `${OMA_TAGS.JOB}:${job.id}`,
    `${OMA_TAGS.STATUS}:BYPASS_NO_SURFACING`,
    `${OMA_TAGS.MSG}:Finished stock lens - no generator curves required. Route to edger.`,
  ];
  return buildOmaFrame(lines);
}

/**
 * Parse an OMA data frame from a Buffer.
 * Returns the parsed lines and validated checksum.
 */
export function parseOmaFrame(data: Buffer): { lines: string[]; valid: boolean } {
  if (data.length < 4) {
    return { lines: [], valid: false };
  }

  // Find STX and ETX
  const stxIdx = data.indexOf(STX);
  const etxIdx = data.indexOf(ETX, stxIdx + 1);

  if (stxIdx === -1 || etxIdx === -1) {
    return { lines: [], valid: false };
  }

  const payload = data.subarray(stxIdx + 1, etxIdx);
  const receivedChecksum = data[etxIdx + 1];

  // Verify checksum
  let computedChecksum = 0;
  for (let i = 0; i < payload.length; i++) {
    computedChecksum ^= payload[i];
  }
  const valid = (computedChecksum & 0x7F) === receivedChecksum;

  const payloadStr = payload.toString('ascii');
  const lines = payloadStr.split(/\r?\n/).filter(l => l.trim().length > 0);

  return { lines, valid };
}

/**
 * Parse OMA tag:value lines into a key-value map.
 */
export function parseOmaLines(lines: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0) {
      const tag = line.substring(0, colonIdx).trim().toUpperCase();
      const value = line.substring(colonIdx + 1).trim();
      if (tag && value) {
        result[tag] = value;
      }
    }
  }
  return result;
}

/**
 * Convert a job object into OMA tag:value lines.
 * Includes calculated surfacing values when available.
 * For finished (stock) lenses, surfacing tags are excluded.
 */
export function jobToOmaLines(job: OmaJob): string[] {
  const lines: string[] = [];
  lines.push(`${OMA_TAGS.JOB}:${job.id}`);
  if (job.patientName) lines.push(`${OMA_TAGS.PATNAME}:${job.patientName}`);
  lines.push(`${OMA_TAGS.SPH}:${job.sphere.toFixed(2)}`);
  lines.push(`${OMA_TAGS.CYL}:${job.cylinder.toFixed(2)}`);
  lines.push(`${OMA_TAGS.AX}:${job.axis}`);
  if (job.prism !== undefined) lines.push(`${OMA_TAGS.PRISM}:${job.prism.toFixed(2)}`);
  if (job.base) lines.push(`${OMA_TAGS.BASE}:${job.base}`);
  if (job.add !== undefined) lines.push(`${OMA_TAGS.ADD}:${job.add.toFixed(2)}`);
  if (job.segHeight !== undefined) lines.push(`${OMA_TAGS.SEGHT}:${job.segHeight.toFixed(1)}`);
  if (job.fittingHeight !== undefined) lines.push(`${OMA_TAGS.FITTING}:${job.fittingHeight.toFixed(1)}`);
  if (job.frameA !== undefined) lines.push(`${OMA_TAGS.A}:${job.frameA.toFixed(1)}`);
  if (job.frameB !== undefined) lines.push(`${OMA_TAGS.B}:${job.frameB.toFixed(1)}`);
  if (job.dbl !== undefined) lines.push(`${OMA_TAGS.DBL}:${job.dbl.toFixed(1)}`);
  if (job.ed !== undefined) lines.push(`${OMA_TAGS.ED}:${job.ed.toFixed(1)}`);
  if (job.lensMaterial) lines.push(`${OMA_TAGS.LENS}:${job.lensMaterial}`);
  if (job.grindType) lines.push(`${OMA_TAGS.GRIND}:${job.grindType}`);
  if (job.bevelType) lines.push(`${OMA_TAGS.BEVEL}:${job.bevelType}`);
  if (job.traceFormat) lines.push(`${OMA_TAGS.TRCFMT}:${job.traceFormat}`);
  if (job.traceData && job.traceData.length > 0) {
    lines.push(`${OMA_TAGS.R}:${job.traceData.join(',')}`);
  }

  // Only include surfacing tags for non-finished lenses
  if (!job.isFinishedLens) {
    if (job.materialIndex !== undefined) lines.push(`${OMA_TAGS.MATL}:${job.materialIndex.toFixed(3)}`);
    if (job.toolIndex !== undefined) lines.push(`${OMA_TAGS.TOOL}:${job.toolIndex.toFixed(3)}`);
    if (job.lensCurveSpherical !== undefined) lines.push(`${OMA_TAGS.LCS}:${job.lensCurveSpherical.toFixed(2)}`);
    if (job.lensCurveCylinder !== undefined) lines.push(`${OMA_TAGS.LCC}:${job.lensCurveCylinder.toFixed(2)}`);
    if (job.lensCurveAxis !== undefined) lines.push(`${OMA_TAGS.LCA}:${job.lensCurveAxis}`);
    if (job.nominalBaseCurve !== undefined) lines.push(`${OMA_TAGS.BC}:${job.nominalBaseCurve.toFixed(2)}`);
    if (job.trueBaseCurve !== undefined) lines.push(`${OMA_TAGS.BC}:${job.trueBaseCurve.toFixed(2)}`);
    if (job.centerThickness !== undefined) lines.push(`${OMA_TAGS.CT}:${job.centerThickness.toFixed(2)}`);
  }

  // Mark finished lens status in OMA packet
  if (job.isFinishedLens) {
    lines.push(`${OMA_TAGS.STATUS}:FINISHED_STOCK`);
    lines.push(`${OMA_TAGS.MSG}:Stock lens - no generator surfacing required. Ready for edging.`);
  }

  return lines;
}

/**
 * Build a complete OMA data transmission sequence for a job.
 * For finished lenses destined for the generator, sends a bypass frame instead.
 */
export function buildOmaTransmission(job: OmaJob, targetMachine?: 'generator' | 'edger'): Buffer[] {
  if (job.isFinishedLens && targetMachine === 'generator') {
    // Send bypass frame to generator
    const frame = buildGeneratorBypassFrame(job);
    return [Buffer.from([ACK]), frame];
  }

  const lines = jobToOmaLines(job);
  const frame = buildOmaFrame(lines);
  return [Buffer.from([ACK]), frame];
}