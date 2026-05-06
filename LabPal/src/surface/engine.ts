/**
 * LabPal Surfacing Calculation Engine
 *
 * Standard optical surfacing formulas for converting a doctor's prescription
 * into generator/lap tool curves. Handles:
 *   - Plus-cylinder to minus-cylinder transposition
 *   - Ocular back curve computation from true base curve
 *   - Index translation (tooling index → material index)
 *   - Optical rounding (0.01 D precision for display, 0.12 D steps for generator)
 */

// ---------- Types ----------

export interface PrescriptionRx {
  sphere: number;   // Diopters (e.g., -2.50)
  cylinder: number; // Diopters (e.g., -0.75)
  axis: number;     // Degrees (0-180)
  add?: number;     // Diopters (e.g., +1.75)
}

export interface LensBlankSpec {
  /** Lens material refractive index (e.g., CR-39 = 1.498) */
  materialIndex: number;
  /** Tooling index (standard optical generators use 1.530) */
  toolIndex: number;
  /** Nominal front base curve in diopters (e.g., 4.00 D) */
  nominalBaseCurve: number;
  /** True measured front curve in diopters (e.g., 6.12 D) */
  trueBaseCurve: number;
  /** Center thickness in mm */
  centerThickness: number;
  /** Minimum edge thickness in mm (optional, for edger) */
  minEdgeThickness?: number;
}

export interface SurfacingResult {
  /** Target spherical back power (ocular curve) */
  targetSphericalBack: number;
  /** Target cylindrical back power (second meridian) */
  targetCylindricalBack: number;
  /** Tool curve for spherical meridian (what generator cuts) */
  toolCurveSpherical: number;
  /** Tool curve for cylindrical meridian */
  toolCurveCylindrical: number;
  /** Axis for generator alignment */
  generatorAxis: number;
  /** Transposed prescription used */
  transposedRx: PrescriptionRx;
  /** Whether transposition was applied */
  transposed: boolean;
  /** Rounding info */
  roundingStep: number;
}

export interface JobCalculationRequest {
  jobId?: string;
  customerName: string;
  rightEye: {
    rx: PrescriptionRx;
    blank: LensBlankSpec;
  };
  leftEye: {
    rx: PrescriptionRx;
    blank: LensBlankSpec;
  };
}

export interface EyeCalculation {
  rx: PrescriptionRx;
  blank: LensBlankSpec;
  result: SurfacingResult;
}

export interface JobCalculationResult {
  jobId: string;
  customerName: string;
  rightEye: EyeCalculation;
  leftEye: EyeCalculation;
  createdAt: string;
}

// ---------- Lookup Tables ----------

export const LENS_MATERIALS: Record<string, { name: string; index: number; description: string }> = {
  'CR39':       { name: 'CR-39',       index: 1.498, description: 'Standard plastic' },
  'POLY':       { name: 'Polycarbonate', index: 1.586, description: 'Impact-resistant' },
  'TRIVEX':     { name: 'Trivex',        index: 1.530, description: 'Lightweight, impact-resistant' },
  'HI-INDEX-1.60': { name: 'Hi-Index 1.60', index: 1.600, description: 'Mid-index' },
  'HI-INDEX-1.67': { name: 'Hi-Index 1.67', index: 1.670, description: 'High-index' },
  'HI-INDEX-1.74': { name: 'Hi-Index 1.74', index: 1.740, description: 'Ultra high-index' },
  'CROWN':      { name: 'Crown Glass',  index: 1.523, description: 'Standard glass' },
};

export const DEFAULT_TOOL_INDEX = 1.530;

// ---------- Transposition ----------

/**
 * Transpose a prescription from plus-cylinder to minus-cylinder format.
 * If already in minus-cylinder (cylinder <= 0), returns as-is.
 *
 * Transposition rules:
 *   New SPH = SPH + CYL
 *   New CYL = -CYL
 *   New AX  = AX + 90 (wrap to 0-180)
 */
export function transposeToMinusCylinder(rx: PrescriptionRx): { rx: PrescriptionRx; wasTransposed: boolean } {
  if (rx.cylinder <= 0) {
    // Already in minus-cylinder form
    return { rx: { ...rx }, wasTransposed: false };
  }

  let newSphere = rx.sphere + rx.cylinder;
  let newCylinder = -rx.cylinder;
  let newAxis = rx.axis + 90;

  // Wrap axis to 0-180 range
  if (newAxis >= 180) {
    newAxis -= 180;
  }

  return {
    rx: {
      sphere: newSphere,
      cylinder: newCylinder,
      axis: newAxis,
      add: rx.add,
    },
    wasTransposed: true,
  };
}

// ---------- Optical Rounding ----------

/**
 * Round to the nearest optical diopter step.
 * Standard generator steps: 0.12 D (1/8 diopter), 0.01 D for fine calculation.
 */
export function roundDiopter(value: number, step: number = 0.01): number {
  return Math.round(value / step) * step;
}

/**
 * Round to nearest 0.12 D step (standard generator lap tool increment).
 * 1/8 diopter steps: 0.00, 0.12, 0.25, 0.37, 0.50, 0.62, 0.75, 0.87, 1.00, ...
 */
export function roundToToolStep(value: number): number {
  return roundDiopter(value, 0.12);
}

// ---------- Core Calculation ----------

/**
 * Calculate surfacing curves for a given prescription and lens blank.
 *
 * Steps:
 *   1. Transpose to minus-cylinder if needed
 *   2. Target spherical back curve: D1_sph = SPH - BC_true
 *   3. Target cylindrical back curve: D1_cyl = (SPH + CYL) - BC_true
 *   4. Convert to tool curves using index translation:
 *        Tool_Curve = D1_target × (n_tool - 1) / (n_mat - 1)
 *   5. Round to optical precision
 */
export function calculateSurfacing(
  rx: PrescriptionRx,
  blank: LensBlankSpec,
  roundingStep: number = 0.01,
): SurfacingResult {
  // Step 1: Transpose to minus-cylinder
  const { rx: rxMinus, wasTransposed } = transposeToMinusCylinder(rx);

  const { sphere, cylinder, axis } = rxMinus;

  // Step 2: Target ocular curves
  // First meridian (spherical power meridian)
  const targetSphericalBack = sphere - blank.trueBaseCurve;
  // Second meridian (cylinder power meridian)
  const targetCylindricalBack = (sphere + cylinder) - blank.trueBaseCurve;

  // Step 3: Index translation to tool curves
  const indexRatio = (blank.toolIndex - 1) / (blank.materialIndex - 1);

  let toolCurveSpherical = targetSphericalBack * indexRatio;
  let toolCurveCylindrical = targetCylindricalBack * indexRatio;

  // Step 4: Rounding
  toolCurveSpherical = roundDiopter(toolCurveSpherical, roundingStep);
  toolCurveCylindrical = roundDiopter(toolCurveCylindrical, roundingStep);

  // Generator axis is the cylinder axis from the minus-cylinder form
  const generatorAxis = axis;

  return {
    targetSphericalBack: roundDiopter(targetSphericalBack, roundingStep),
    targetCylindricalBack: roundDiopter(targetCylindricalBack, roundingStep),
    toolCurveSpherical,
    toolCurveCylindrical,
    generatorAxis,
    transposedRx: rxMinus,
    transposed: wasTransposed,
    roundingStep,
  };
}

/**
 * Full calculation for both eyes of a job.
 */
export function calculateJob(request: JobCalculationRequest): JobCalculationResult {
  const rightResult = calculateSurfacing(request.rightEye.rx, request.rightEye.blank);
  const leftResult = calculateSurfacing(request.leftEye.rx, request.leftEye.blank);

  return {
    jobId: request.jobId || `JOB-${String(Date.now()).slice(-6)}`,
    customerName: request.customerName,
    rightEye: {
      rx: rightResult.transposedRx,
      blank: request.rightEye.blank,
      result: rightResult,
    },
    leftEye: {
      rx: leftResult.transposedRx,
      blank: request.leftEye.blank,
      result: leftResult,
    },
    createdAt: new Date().toISOString(),
  };
}

/**
 * Generate a human-readable summary of surfacing results.
 */
export function formatSurfacingResult(result: SurfacingResult): string {
  const lines: string[] = [];
  lines.push(`Target Back SPH: ${result.targetSphericalBack.toFixed(2)} D`);
  lines.push(`Target Back CYL: ${result.targetCylindricalBack.toFixed(2)} D`);
  lines.push(`Tool Curve SPH:  ${result.toolCurveSpherical.toFixed(2)} D`);
  lines.push(`Tool Curve CYL:  ${result.toolCurveCylindrical.toFixed(2)} D`);
  lines.push(`Generator Axis:  ${result.generatorAxis}°`);
  if (result.transposed) {
    lines.push(`(Prescription transposed from plus-cylinder)`);
  }
  return lines.join('\n');
}