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
export {};
//# sourceMappingURL=server.d.ts.map