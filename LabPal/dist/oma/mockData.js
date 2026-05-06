"use strict";
/**
 * Mock OMA Job Data for testing without physical machines.
 * This file contains sample job records and frame trace data
 * that simulate what the National Optronics machines would send/receive.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SAMPLE_JOBS = void 0;
exports.generateWayfarerTrace = generateWayfarerTrace;
exports.generateMockTrace = generateMockTrace;
exports.generateMockBevelTrace = generateMockBevelTrace;
exports.createMockJob = createMockJob;
const protocol_1 = require("./protocol");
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
function generateWayfarerTrace(points = 180) {
    const trace = [];
    // Wayfarer shape: trapezoidal with rounded corners
    // Boxing: A=52mm, B=42mm, DBL=18mm
    const halfA = 26; // half width
    const halfB = 21; // half height
    for (let i = 0; i < points; i++) {
        const angle = (i / points) * 2 * Math.PI;
        const deg = (angle * 180) / Math.PI; // degrees for easier shape logic
        // Base radius modulated by angle
        let r;
        if (deg <= 90) {
            // Q1: 0° (right) to 90° (top)
            r = halfA * Math.cos(angle) + halfB * Math.sin(angle);
        }
        else if (deg <= 180) {
            // Q2: 90° (top) to 180° (left)
            r = -halfA * Math.cos(angle) + halfB * Math.sin(angle);
        }
        else if (deg <= 270) {
            // Q3: 180° (left) to 270° (bottom)
            r = -halfA * Math.cos(angle) - halfB * Math.sin(angle);
        }
        else {
            // Q4: 270° (bottom) to 360° (right)
            r = halfA * Math.cos(angle) - halfB * Math.sin(angle);
        }
        // Normalize to a radius vector
        r = Math.abs(r);
        // Corner rounding at angles near corners (0°, 90°, 180°, 270°)
        const cornerWidth = 25; // degrees of corner rounding
        const nearestCorner = Math.round(deg / 90) * 90;
        const cornerDist = Math.abs(deg - nearestCorner);
        if (cornerDist < cornerWidth) {
            // Apply corner rounding
            const t = cornerDist / cornerWidth;
            const roundFactor = 1 - (1 - t) * (1 - t) * 0.4; // parabolic softening
            r *= roundFactor;
        }
        // Slight angular variation for realism
        r += (Math.random() - 0.5) * 0.3;
        trace.push(Math.round(Math.max(r, 8) * 100) / 100);
    }
    return trace;
}
function generateMockTrace(points = 36) {
    const trace = [];
    for (let i = 0; i < points; i++) {
        const angle = (i / points) * 2 * Math.PI;
        // Simulate an oval-ish frame shape: base radius ~30mm ± variation
        const baseRadius = 30;
        const a = 5; // horizontal deviation
        const b = 8; // vertical deviation
        // Parametric oval: r(θ) = base + a*cos(2θ) + b*sin(2θ) + noise
        const radius = baseRadius
            + a * Math.cos(2 * angle)
            + b * Math.sin(2 * angle)
            + (Math.random() - 0.5) * 0.5; // minor noise
        trace.push(Math.round(radius * 100) / 100);
    }
    return trace;
}
/**
 * Generate a mock edge bevel trace.
 * Similar to frame trace but with bevel offset values.
 */
function generateMockBevelTrace(points = 36) {
    const trace = [];
    for (let i = 0; i < points; i++) {
        const angle = (i / points) * 2 * Math.PI;
        // Bevel typically sits 0.5–1.0 mm inside the lens edge
        const baseRadius = 29;
        const a = 4.5;
        const b = 7;
        const radius = baseRadius
            + a * Math.cos(2 * angle)
            + b * Math.sin(2 * angle)
            + (Math.random() - 0.5) * 0.3;
        trace.push(Math.round(radius * 100) / 100);
    }
    return trace;
}
// ---------- Sample Jobs ----------
exports.SAMPLE_JOBS = [
    {
        id: 'JOB-001',
        patientName: 'John Smith',
        sphere: -2.50,
        cylinder: -0.75,
        axis: 180,
        prism: 0.5,
        base: 'BU',
        add: 1.75,
        segHeight: 22,
        fittingHeight: 24,
        frameA: 52,
        frameB: 42,
        dbl: 18,
        ed: 55,
        lensMaterial: 'CR39',
        grindType: 'spherical',
        bevelType: 'standard',
        edgeType: 'standard',
        traceFormat: 'POLAR',
        traceData: generateMockTrace(36),
        status: protocol_1.JobStatus.QUEUED,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
    {
        id: 'JOB-002',
        patientName: 'Sarah Johnson',
        sphere: -4.00,
        cylinder: -1.25,
        axis: 90,
        add: 2.25,
        segHeight: 20,
        fittingHeight: 22,
        frameA: 48,
        frameB: 38,
        dbl: 20,
        ed: 50,
        lensMaterial: 'Polycarbonate',
        grindType: 'aspheric',
        bevelType: 'standard',
        edgeType: 'thin',
        traceFormat: 'POLAR',
        traceData: generateMockTrace(36),
        status: protocol_1.JobStatus.QUEUED,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
    {
        id: 'JOB-003',
        patientName: 'Robert Chen',
        sphere: +1.50,
        cylinder: -2.00,
        axis: 45,
        prism: 1.0,
        base: 'BI',
        frameA: 54,
        frameB: 44,
        dbl: 16,
        ed: 57,
        lensMaterial: 'Trivex',
        grindType: 'toric',
        bevelType: 'custom',
        edgeType: 'polished',
        traceFormat: 'POLAR',
        traceData: generateMockTrace(36),
        status: protocol_1.JobStatus.QUEUED,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
    {
        id: 'JOB-004',
        patientName: 'Emily Davis',
        sphere: 0.00,
        cylinder: -0.50,
        axis: 135,
        add: 1.50,
        segHeight: 18,
        fittingHeight: 20,
        frameA: 50,
        frameB: 40,
        dbl: 19,
        ed: 53,
        lensMaterial: 'CR39',
        grindType: 'plano',
        bevelType: 'standard',
        edgeType: 'standard',
        traceFormat: 'POLAR',
        traceData: generateMockTrace(36),
        status: protocol_1.JobStatus.QUEUED,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
];
/**
 * Create a new mock job with given prescription values.
 * This is used when the dashboard user manually inputs a test RX.
 */
function createMockJob(patientName, sphere, cylinder, axis, options) {
    return {
        id: `JOB-${String(Date.now()).slice(-6)}`,
        patientName,
        sphere,
        cylinder,
        axis,
        traceData: generateMockTrace(36),
        traceFormat: 'POLAR',
        lensMaterial: 'CR39',
        grindType: 'spherical',
        bevelType: 'standard',
        edgeType: 'standard',
        status: protocol_1.JobStatus.QUEUED,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...options,
    };
}
//# sourceMappingURL=mockData.js.map