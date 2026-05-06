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
export interface PrescriptionRx {
    sphere: number;
    cylinder: number;
    axis: number;
    add?: number;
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
export declare const LENS_MATERIALS: Record<string, {
    name: string;
    index: number;
    description: string;
}>;
export declare const DEFAULT_TOOL_INDEX = 1.53;
/**
 * Transpose a prescription from plus-cylinder to minus-cylinder format.
 * If already in minus-cylinder (cylinder <= 0), returns as-is.
 *
 * Transposition rules:
 *   New SPH = SPH + CYL
 *   New CYL = -CYL
 *   New AX  = AX + 90 (wrap to 0-180)
 */
export declare function transposeToMinusCylinder(rx: PrescriptionRx): {
    rx: PrescriptionRx;
    wasTransposed: boolean;
};
/**
 * Round to the nearest optical diopter step.
 * Standard generator steps: 0.12 D (1/8 diopter), 0.01 D for fine calculation.
 */
export declare function roundDiopter(value: number, step?: number): number;
/**
 * Round to nearest 0.12 D step (standard generator lap tool increment).
 * 1/8 diopter steps: 0.00, 0.12, 0.25, 0.37, 0.50, 0.62, 0.75, 0.87, 1.00, ...
 */
export declare function roundToToolStep(value: number): number;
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
export declare function calculateSurfacing(rx: PrescriptionRx, blank: LensBlankSpec, roundingStep?: number): SurfacingResult;
/**
 * Full calculation for both eyes of a job.
 */
export declare function calculateJob(request: JobCalculationRequest): JobCalculationResult;
/**
 * Generate a human-readable summary of surfacing results.
 */
export declare function formatSurfacingResult(result: SurfacingResult): string;
//# sourceMappingURL=engine.d.ts.map