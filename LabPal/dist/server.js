"use strict";
/**
 * LabPal Server - OMA Lab Management System
 *
 * Main entry point. Initializes:
 *   - Express REST API on port 3001
 *   - WebSocket server on port 3002 (for real-time dashboard updates)
 *   - Serial Port Manager for 3 National Optronics machines
 *   - In-memory Job Store
 *
 * REST Endpoints:
 *   POST /api/jobs/calculate - Compute surfacing curves and create job
 *   POST /api/jobs          - Create a new job
 *   GET  /api/jobs          - List all jobs
 *   GET  /api/jobs/:id      - Get job details
 *   GET  /api/jobs/:id/oma  - Get OMA packet for a job (machine endpoint)
 *   PATCH /api/jobs/:id/status - Update job status
 *   DELETE /api/jobs/:id    - Delete a job
 *   GET  /api/machines      - Get machine statuses
 *   GET  /api/logs          - Get serial traffic log
 *   GET  /api/stats         - Get queue statistics
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const http_1 = __importDefault(require("http"));
const ws_1 = require("ws");
const jobStore_1 = require("./db/jobStore");
const portManager_1 = require("./serial/portManager");
const protocol_1 = require("./oma/protocol");
const engine_1 = require("./surface/engine");
const lensStore_1 = require("./db/lensStore");
const printTicket_1 = require("./print/printTicket");
// Load config
const configPath = require('path').join(__dirname, '..', 'config', 'machines.json');
const config = require(configPath);
// ---------- Initialize ----------
const app = (0, express_1.default)();
const server = http_1.default.createServer(app);
const wss = new ws_1.WebSocketServer({ port: config.server.wsPort || 3002 });
const jobStore = jobStore_1.JobStore.getInstance();
const portManager = new portManager_1.PortManager(() => jobStore.getAll(), (id) => jobStore.getById(id), (id, status) => { jobStore.updateStatus(id, status); });
// Middleware
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// ---------- WebSocket for real-time dashboard ----------
const wsClients = new Set();
wss.on('connection', (ws) => {
    wsClients.add(ws);
    console.log(`[WS] Dashboard client connected (${wsClients.size} total)`);
    // Send initial state on connection
    ws.send(JSON.stringify({
        type: 'initial_state',
        jobs: jobStore.getAll(),
        machines: portManager.getMachineStatuses(),
        stats: jobStore.getStats(),
        logs: portManager.getLogs(),
    }));
    ws.on('close', () => {
        wsClients.delete(ws);
        console.log(`[WS] Dashboard client disconnected (${wsClients.size} remaining)`);
    });
});
/** Broadcast data to all connected dashboard clients */
function broadcast(type, data) {
    const message = JSON.stringify({ type, ...data });
    for (const ws of wsClients) {
        if (ws.readyState === ws_1.WebSocket.OPEN) {
            ws.send(message);
        }
    }
}
// Forward serial port logs to WebSocket clients
portManager.onLog((entry) => {
    broadcast('serial_log', { entry });
});
// ---------- REST API Endpoints ----------
/**
 * POST /api/jobs/calculate - Compute surfacing curves and create calculated job
 *
 * Accepts a full prescription with lens blank specs for both eyes,
 * runs the optical surfacing calculation engine, stores the results,
 * and returns the computed tool curves.
 */
app.post('/api/jobs/calculate', (req, res) => {
    try {
        const { customerName, rightEye, leftEye } = req.body;
        if (!customerName || !rightEye || !leftEye) {
            return res.status(400).json({ error: 'Missing required fields: customerName, rightEye, leftEye' });
        }
        // Helper to process one eye
        function processEye(eye, eyeLabel) {
            const { rx, blank } = eye;
            if (!rx || !blank) {
                throw new Error(`${eyeLabel} eye requires rx and blank objects`);
            }
            const { sphere, cylinder, axis, add } = rx;
            if (sphere === undefined || cylinder === undefined || axis === undefined) {
                throw new Error(`${eyeLabel} eye RX missing sphere, cylinder, or axis`);
            }
            const { materialKey, nominalBaseCurve, trueBaseCurve, centerThickness } = blank;
            if (!materialKey || nominalBaseCurve === undefined || trueBaseCurve === undefined || centerThickness === undefined) {
                throw new Error(`${eyeLabel} eye blank missing materialKey, nominalBaseCurve, trueBaseCurve, or centerThickness`);
            }
            const material = engine_1.LENS_MATERIALS[materialKey];
            if (!material) {
                throw new Error(`${eyeLabel} eye unknown material key: ${materialKey}. Valid: ${Object.keys(engine_1.LENS_MATERIALS).join(', ')}`);
            }
            const prescRx = {
                sphere: parseFloat(sphere),
                cylinder: parseFloat(cylinder),
                axis: parseInt(axis, 10),
                add: add !== undefined ? parseFloat(add) : undefined,
            };
            const blankSpec = {
                materialIndex: material.index,
                toolIndex: engine_1.DEFAULT_TOOL_INDEX,
                nominalBaseCurve: parseFloat(nominalBaseCurve),
                trueBaseCurve: parseFloat(trueBaseCurve),
                centerThickness: parseFloat(centerThickness),
            };
            const result = (0, engine_1.calculateSurfacing)(prescRx, blankSpec);
            return {
                rx: prescRx,
                blank: {
                    ...blankSpec,
                    materialKey,
                    materialName: material.name,
                },
                transposedRx: result.transposedRx,
                transposed: result.transposed,
                targetBackSpherical: result.targetSphericalBack,
                targetBackCylindrical: result.targetCylindricalBack,
                toolCurveSpherical: result.toolCurveSpherical,
                toolCurveCylindrical: result.toolCurveCylindrical,
                generatorAxis: result.generatorAxis,
            };
        }
        const rightEyeResult = processEye(rightEye, 'Right');
        const leftEyeResult = processEye(leftEye, 'Left');
        // Generate job ID
        const jobId = `JOB-${String(Date.now()).slice(-6)}`;
        // Store right eye job
        const rightJob = jobStore.createCalculated({
            id: `${jobId}-OD`,
            patientName: `${customerName} (OD)`,
            sphere: rightEyeResult.transposedRx.sphere,
            cylinder: rightEyeResult.transposedRx.cylinder,
            axis: rightEyeResult.transposedRx.axis,
            add: rightEyeResult.rx.add,
            lensMaterial: rightEyeResult.blank.materialName,
            materialIndex: rightEyeResult.blank.materialIndex,
            toolIndex: rightEyeResult.blank.toolIndex,
            nominalBaseCurve: rightEyeResult.blank.nominalBaseCurve,
            trueBaseCurve: rightEyeResult.blank.trueBaseCurve,
            centerThickness: rightEyeResult.blank.centerThickness,
            lensCurveSpherical: rightEyeResult.toolCurveSpherical,
            lensCurveCylinder: rightEyeResult.toolCurveCylindrical,
            lensCurveAxis: rightEyeResult.generatorAxis,
        });
        // Store left eye job
        const leftJob = jobStore.createCalculated({
            id: `${jobId}-OS`,
            patientName: `${customerName} (OS)`,
            sphere: leftEyeResult.transposedRx.sphere,
            cylinder: leftEyeResult.transposedRx.cylinder,
            axis: leftEyeResult.transposedRx.axis,
            add: leftEyeResult.rx.add,
            lensMaterial: leftEyeResult.blank.materialName,
            materialIndex: leftEyeResult.blank.materialIndex,
            toolIndex: leftEyeResult.blank.toolIndex,
            nominalBaseCurve: leftEyeResult.blank.nominalBaseCurve,
            trueBaseCurve: leftEyeResult.blank.trueBaseCurve,
            centerThickness: leftEyeResult.blank.centerThickness,
            lensCurveSpherical: leftEyeResult.toolCurveSpherical,
            lensCurveCylinder: leftEyeResult.toolCurveCylindrical,
            lensCurveAxis: leftEyeResult.generatorAxis,
        });
        // Broadcast to dashboard
        broadcast('job_created', { job: rightJob });
        broadcast('job_created', { job: leftJob });
        const result = {
            jobId,
            customerName,
            rightEye: rightEyeResult,
            leftEye: leftEyeResult,
            createdAt: new Date().toISOString(),
        };
        res.status(201).json(result);
    }
    catch (err) {
        res.status(400).json({ error: err.message });
    }
});
/**
 * POST /api/jobs/finished - Create a finished (stock) lens job - bypasses generator
 */
app.post('/api/jobs/finished', (req, res) => {
    try {
        const { patientName, sphere, cylinder, axis, add, lensMaterial, frameA, frameB, dbl } = req.body;
        if (!patientName || sphere === undefined || cylinder === undefined || axis === undefined) {
            return res.status(400).json({ error: 'Missing required fields: patientName, sphere, cylinder, axis' });
        }
        const jobId = `JOB-FIN-${String(Date.now()).slice(-6)}`;
        const job = jobStore.createFinishedLens({
            id: jobId,
            patientName,
            sphere: parseFloat(sphere),
            cylinder: parseFloat(cylinder),
            axis: parseInt(axis, 10),
            add: add !== undefined ? parseFloat(add) : undefined,
            lensMaterial: lensMaterial || 'Stock Lens',
            frameA: frameA !== undefined ? parseFloat(frameA) : undefined,
            frameB: frameB !== undefined ? parseFloat(frameB) : undefined,
            dbl: dbl !== undefined ? parseFloat(dbl) : undefined,
        });
        broadcast('job_created', { job });
        res.status(201).json(job);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * POST /api/jobs - Create/queue a new job (manual RX entry)
 */
app.post('/api/jobs', (req, res) => {
    try {
        const { patientName, sphere, cylinder, axis, prism, base, add, segHeight, lensMaterial, frameA, frameB, dbl } = req.body;
        if (!patientName || sphere === undefined || cylinder === undefined || axis === undefined) {
            return res.status(400).json({ error: 'Missing required fields: patientName, sphere, cylinder, axis' });
        }
        const job = jobStore.create({
            patientName,
            sphere: parseFloat(sphere),
            cylinder: parseFloat(cylinder),
            axis: parseInt(axis, 10),
            prism: prism !== undefined ? parseFloat(prism) : undefined,
            base,
            add: add !== undefined ? parseFloat(add) : undefined,
            segHeight: segHeight !== undefined ? parseFloat(segHeight) : undefined,
            lensMaterial,
            frameA: frameA !== undefined ? parseFloat(frameA) : undefined,
            frameB: frameB !== undefined ? parseFloat(frameB) : undefined,
            dbl: dbl !== undefined ? parseFloat(dbl) : undefined,
        });
        // Broadcast to dashboard
        broadcast('job_created', { job });
        res.status(201).json(job);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * GET /api/jobs - List all jobs (optionally filter by status)
 */
app.get('/api/jobs', (req, res) => {
    try {
        const statusFilter = req.query.status;
        let jobs;
        if (statusFilter && Object.values(protocol_1.JobStatus).includes(statusFilter)) {
            jobs = jobStore.getAll(statusFilter);
        }
        else {
            jobs = jobStore.getAll();
        }
        res.json({ jobs, total: jobs.length });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * GET /api/jobs/:id - Get a single job
 */
app.get('/api/jobs/:id', (req, res) => {
    try {
        const job = jobStore.getById(req.params.id);
        if (!job) {
            return res.status(404).json({ error: 'Job not found' });
        }
        res.json(job);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * GET /api/jobs/:id/trace - Get trace data for a job (for UI rendering)
 * Returns the polar coordinate array and computed frame measurements.
 */
app.get('/api/jobs/:id/trace', (req, res) => {
    try {
        const job = jobStore.getById(req.params.id);
        if (!job) {
            return res.status(404).json({ error: 'Job not found' });
        }
        if (!job.traceData || job.traceData.length === 0) {
            return res.status(404).json({ error: 'No trace data found for this job' });
        }
        // Compute frame measurements from trace data
        const trace = job.traceData;
        const points = trace.length;
        // Convert polar to cartesian to find min/max
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < points; i++) {
            const angle = (i / points) * 2 * Math.PI;
            const r = trace[i];
            const x = r * Math.cos(angle);
            const y = r * Math.sin(angle);
            if (x < minX)
                minX = x;
            if (x > maxX)
                maxX = x;
            if (y < minY)
                minY = y;
            if (y > maxY)
                maxY = y;
        }
        const aDim = Math.round((maxX - minX) * 10) / 10;
        const bDim = Math.round((maxY - minY) * 10) / 10;
        const ed = Math.round(Math.sqrt(aDim * aDim + bDim * bDim) * 10) / 10;
        // Build cartesian points for rendering
        const cartesianPoints = trace.map((r, i) => {
            const angle = (i / points) * 2 * Math.PI;
            return {
                angle: Math.round(angle * 180 / Math.PI),
                radius: r,
                x: Math.round(r * Math.cos(angle) * 100) / 100,
                y: Math.round(r * Math.sin(angle) * 100) / 100,
            };
        });
        res.json({
            jobId: job.id,
            traceFormat: job.traceFormat || 'POLAR',
            pointCount: points,
            traceData: trace,
            cartesianPoints,
            frameMeasurements: {
                aDimension: aDim,
                bDimension: bDim,
                effectiveDiameter: ed,
                dbl: job.dbl || 0,
            },
            jobRef: {
                patientName: job.patientName,
                sphere: job.sphere,
                cylinder: job.cylinder,
                axis: job.axis,
            },
        });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * POST /api/jobs/:id/trace - Store trace data on a job (from tracer)
 */
app.post('/api/jobs/:id/trace', (req, res) => {
    try {
        const { traceData, traceFormat } = req.body;
        if (!traceData || !Array.isArray(traceData) || traceData.length < 3) {
            return res.status(400).json({ error: 'traceData must be an array of at least 3 radius values' });
        }
        const job = jobStore.updateTrace(req.params.id, traceData, traceFormat || 'POLAR');
        if (!job) {
            return res.status(404).json({ error: 'Job not found' });
        }
        broadcast('job_updated', { job });
        res.json({ jobId: job.id, traceCount: traceData.length });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * GET /api/jobs/:id/oma - Get OMA packet for machine consumption
 * This is the endpoint a machine would query to pull its OMA data.
 */
app.get('/api/jobs/:id/oma', (req, res) => {
    try {
        const omaPacket = jobStore.getOmaPacket(req.params.id);
        if (!omaPacket) {
            return res.status(404).json({ error: 'Job not found' });
        }
        res.json({
            jobId: omaPacket.job.id,
            packet: omaPacket.packet,
            lines: omaPacket.job,
        });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * PATCH /api/jobs/:id/status - Update job status
 */
app.patch('/api/jobs/:id/status', (req, res) => {
    try {
        const { status } = req.body;
        if (!status || !Object.values(protocol_1.JobStatus).includes(status)) {
            return res.status(400).json({ error: `Invalid status. Must be one of: ${Object.values(protocol_1.JobStatus).join(', ')}` });
        }
        const job = jobStore.updateStatus(req.params.id, status);
        if (!job) {
            return res.status(404).json({ error: 'Job not found' });
        }
        // Broadcast to dashboard
        broadcast('job_updated', { job });
        res.json(job);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * DELETE /api/jobs/:id - Delete a job
 */
app.delete('/api/jobs/:id', (req, res) => {
    try {
        const deleted = jobStore.delete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ error: 'Job not found' });
        }
        // Broadcast to dashboard
        broadcast('job_deleted', { jobId: req.params.id });
        res.status(204).send();
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * GET /api/jobs/:id/print - Generate and download a PDF tray ticket for a job
 * Uses Puppeteer to render a professional 2-part optical lab tray ticket.
 */
app.get('/api/jobs/:id/print', async (req, res) => {
    try {
        const job = jobStore.getById(req.params.id);
        if (!job) {
            return res.status(404).json({ error: 'Job not found' });
        }
        const ticketData = {
            job,
            companyName: 'Pal Optical',
            companyAddress: '123 Vision Way, Optown, ST 12345',
            companyPhone: '(555) 123-4567',
            accountNumber: 'ACC-001',
            invoiceNumber: `INV-${job.id}`,
            specialInstructions: 'Need ASAP by 3pm if possible.',
            basePrice: 45.00,
            framePrice: 89.00,
            edgingPrice: 25.00,
            invoiceTotal: 159.00,
            frameBrand: 'Zyloware Invincilites',
            frameSize: job.frameA && job.dbl ? `${Math.round(job.frameA)} ${Math.round(job.dbl)}` : undefined,
            frameColor: 'Silver/red',
            frameTemple: '145mm',
            frameType: 'Metal Rimless',
            rightEye: {
                horzDecentration: 2.5,
                vertDecentration: 1.0,
                circumference: 142.0,
                segInset: 0.0,
            },
            leftEye: {
                horzDecentration: 2.5,
                vertDecentration: 1.0,
                circumference: 142.0,
                segInset: 0.0,
            },
            lensTypeDescription: job.lensMaterial,
            blockingMedia: 'OWC Wax 60mm',
            blankSpecs: {
                markedBase: job.nominalBaseCurve || 5.50,
                trueCurve: job.trueBaseCurve || 5.370,
                sag: 3.22,
                centerThickness: job.centerThickness || 2.0,
                edgeThickness: 1.2,
                toolIndex: job.toolIndex || 1.530,
                segInset: 0.0,
                padThickness: 0.5,
                thinEdge: 0.8,
                thickEdge: 3.5,
            },
        };
        const pdfBuffer = await (0, printTicket_1.generatePdf)(ticketData);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="tray-ticket-${job.id}.pdf"`);
        res.setHeader('Content-Length', pdfBuffer.length);
        res.send(pdfBuffer);
    }
    catch (err) {
        console.error('[PRINT] PDF generation failed:', err);
        res.status(500).json({ error: 'PDF generation failed: ' + err.message });
    }
});
/**
 * GET /api/machines - Get machine connection statuses
 */
app.get('/api/machines', (req, res) => {
    try {
        const machines = portManager.getMachineStatuses();
        res.json({ machines });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * GET /api/logs - Get serial traffic logs
 */
app.get('/api/logs', (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const logs = portManager.getLogs();
        res.json({ logs: logs.slice(-limit), total: logs.length });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * GET /api/stats - Get queue statistics
 */
app.get('/api/stats', (req, res) => {
    try {
        const stats = jobStore.getStats();
        res.json(stats);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
// ---------- Lens Catalog API Endpoints (Family + Curve based) ----------
const lensStore = lensStore_1.LensStore.getInstance();
/**
 * GET /api/lenses/families - List all lens families with their curves
 */
app.get('/api/lenses/families', (req, res) => {
    try {
        const families = lensStore.getFamiliesWithCurves();
        res.json({ families, total: families.length });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * GET /api/lenses/auto-select/:familyId - Auto-select base curve for an RX
 * Query params: sphere, cylinder
 * Returns the matched LensCurveWithBrand or 404 if no match
 */
app.get('/api/lenses/auto-select/:familyId', (req, res) => {
    try {
        const familyId = parseInt(req.params.familyId, 10);
        const sphere = parseFloat(req.query.sphere);
        const cylinder = parseFloat(req.query.cylinder);
        if (isNaN(sphere) || isNaN(cylinder)) {
            return res.status(400).json({ error: 'Query params sphere and cylinder are required' });
        }
        const curve = lensStore.autoSelectCurve(familyId, sphere, cylinder);
        if (!curve) {
            return res.status(404).json({ error: 'No matching base curve found for this RX' });
        }
        res.json(curve);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * POST /api/lenses/families - Create a new lens family
 */
app.post('/api/lenses/families', (req, res) => {
    try {
        const { brand_name, material_type, refractive_index } = req.body;
        if (!brand_name || !material_type || refractive_index === undefined) {
            return res.status(400).json({ error: 'Missing brand_name, material_type, or refractive_index' });
        }
        const family = lensStore.createFamily({
            brand_name,
            material_type,
            refractive_index: parseFloat(refractive_index),
        });
        res.status(201).json(family);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * POST /api/lenses/curves - Add a base curve variant to a family
 */
app.post('/api/lenses/curves', (req, res) => {
    try {
        const { family_id, nominal_base_curve, true_base_curve, center_thickness_blank, rx_range_min, rx_range_max } = req.body;
        if (!family_id || nominal_base_curve === undefined || true_base_curve === undefined || center_thickness_blank === undefined || rx_range_min === undefined || rx_range_max === undefined) {
            return res.status(400).json({ error: 'Missing required fields' });
        }
        const curve = lensStore.createCurve({
            family_id: parseInt(family_id, 10),
            nominal_base_curve: parseFloat(nominal_base_curve),
            true_base_curve: parseFloat(true_base_curve),
            center_thickness_blank: parseFloat(center_thickness_blank),
            rx_range_min: parseFloat(rx_range_min),
            rx_range_max: parseFloat(rx_range_max),
        });
        res.status(201).json(curve);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * DELETE /api/lenses/families/:id - Delete a lens family and its curves
 */
app.delete('/api/lenses/families/:id', (req, res) => {
    try {
        const id = parseInt(req.params.id, 10);
        lensStore.deleteFamily(id);
        res.status(204).send();
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
/**
 * DELETE /api/lenses/curves/:id - Delete a single curve variant
 */
app.delete('/api/lenses/curves/:id', (req, res) => {
    try {
        const id = parseInt(req.params.id, 10);
        const deleted = lensStore.deleteCurve(id);
        if (!deleted) {
            return res.status(404).json({ error: 'Curve not found' });
        }
        res.status(204).send();
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});
// ---------- Serve Dashboard Static Files ----------
const path = require('path');
app.use(express_1.default.static(path.join(__dirname, '..', 'public')));
// Fallback for SPA routing
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});
// ---------- Start ----------
const PORT = config.server.port || 3001;
const WS_PORT = config.server.wsPort || 3002;
async function start() {
    console.log('╔═══════════════════════════════════════════════╗');
    console.log('║         LabPal - OMA Lab Management          ║');
    console.log('╚═══════════════════════════════════════════════╝');
    console.log('');
    // Initialize serial port connections to machines
    const machineConfigs = config.machines;
    console.log(`[INIT] Found ${machineConfigs.length} machine(s) in config:`);
    for (const mc of machineConfigs) {
        console.log(`       - ${mc.name} (${mc.comPort}) [${mc.mockMode ? 'MOCK' : 'REAL'}]`);
    }
    // Initialize SQLite lens database
    await lensStore.initialize();
    console.log(`[DB] Lens catalog initialized with ${lensStore.count()} blanks`);
    await portManager.initializeMachines(machineConfigs);
    // Start HTTP server
    server.listen(PORT, () => {
        console.log('');
        console.log(`[HTTP] REST API server running on http://localhost:${PORT}`);
        console.log(`[WS]   WebSocket server running on ws://localhost:${WS_PORT}`);
        console.log(`[UI]   Dashboard available at http://localhost:${PORT}`);
        console.log('');
        console.log('Initial job queue:');
        const jobs = jobStore.getAll();
        for (const job of jobs) {
            console.log(`       ${job.id} | ${job.patientName} | SPH:${job.sphere} CYL:${job.cylinder} AX:${job.axis} | [${job.status}]`);
        }
        console.log('');
        console.log('Waiting for machine connections... (mock machines will poll every 10-15s)');
    });
}
// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n[SHUTDOWN] Disconnecting machines...');
    await portManager.disconnectAll();
    wss.close();
    server.close(() => {
        console.log('[SHUTDOWN] Server stopped');
        process.exit(0);
    });
});
process.on('SIGTERM', async () => {
    console.log('\n[SHUTDOWN] Disconnecting machines...');
    await portManager.disconnectAll();
    wss.close();
    server.close(() => {
        console.log('[SHUTDOWN] Server stopped');
        process.exit(0);
    });
});
start().catch((err) => {
    console.error('[FATAL] Failed to start server:', err);
    process.exit(1);
});
//# sourceMappingURL=server.js.map