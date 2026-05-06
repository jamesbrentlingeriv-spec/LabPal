/**
 * Lens Database Seeding Script
 * Populates Vision Ease and Younger Optics lens catalogs
 * Run with: npx ts-node scripts/seed-lenses.ts
 */

import * as fs from 'fs';
import * as path from 'path';

// Node.js type declarations
declare const Buffer: typeof import('buffer').Buffer;
declare const process: NodeJS.Process;

interface SqlJsDatabase { run(sql: string, params?: any): void; exec(sql: string): any; prepare(sql: string): any; export(): Uint8Array; }

interface CurveDef {
  nom: number;
  true: number;
  ct: number;
  min: number;
  max: number;
  dia?: number;
  inset?: number;
  drop?: number;
}

interface FamilyDef {
  brand: string;
  mat: string;
  idx: number;
  type?: string;
  finished?: number;
  segW?: number;
  segD?: number;
  curves: CurveDef[];
}

async function main() {
  const initSqlJs: any = require('sql.js');
  const SQL: any = await initSqlJs();

  const dbPath = path.join(__dirname, '..', 'data', 'labpal.db');
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  let buffer: Buffer | undefined;
  try { if (fs.existsSync(dbPath)) buffer = fs.readFileSync(dbPath); } catch (e) {}

  const db: SqlJsDatabase = new SQL.Database(buffer);

  // Migrate schema if needed (ignore errors if columns already exist)
  try { db.run(`ALTER TABLE lens_families ADD COLUMN lens_type TEXT DEFAULT NULL;`); } catch (e) {}
  try { db.run(`ALTER TABLE lens_families ADD COLUMN is_finished_lens INTEGER DEFAULT 0;`); } catch (e) {}
  try { db.run(`ALTER TABLE lens_families ADD COLUMN seg_width REAL DEFAULT NULL;`); } catch (e) {}
  try { db.run(`ALTER TABLE lens_families ADD COLUMN seg_depth REAL DEFAULT NULL;`); } catch (e) {}
  try { db.run(`ALTER TABLE lens_curves ADD COLUMN diameter REAL DEFAULT NULL;`); } catch (e) {}
  try { db.run(`ALTER TABLE lens_curves ADD COLUMN seg_inset REAL DEFAULT NULL;`); } catch (e) {}
  try { db.run(`ALTER TABLE lens_curves ADD COLUMN seg_drop REAL DEFAULT NULL;`); } catch (e) {}
  console.log('[MIGRATE] Schema updated');

  // Helper to insert family and return ID
  const insertFamily = db.prepare(`
    INSERT INTO lens_families (brand_name, material_type, refractive_index, lens_type, is_finished_lens, seg_width, seg_depth)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  
  const insertCurve = db.prepare(`
    INSERT INTO lens_curves (family_id, nominal_base_curve, true_base_curve, center_thickness_blank, rx_range_min, rx_range_max, diameter, seg_inset, seg_drop)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const checkExists = db.prepare(`SELECT id FROM lens_families WHERE brand_name = ? AND material_type = ?`);

  // Data definitions
  const families: FamilyDef[] = [
    // Vision Ease Polycarbonate SFSV
    {
      brand: 'Vision Ease SFSV Poly', mat: 'POLY', idx: 1.586, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.45, ct: 2.0, min: -12.00, max: -8.25, dia: 75 },
        { nom: 1.00, true: 1.13, ct: 2.0, min: -8.00, max: -6.25, dia: 75 },
        { nom: 2.00, true: 2.03, ct: 2.0, min: -6.00, max: -4.25, dia: 75 },
        { nom: 3.00, true: 2.94, ct: 2.0, min: -4.00, max: -2.25, dia: 75 },
        { nom: 4.00, true: 4.07, ct: 2.0, min: -2.00, max: 2.00, dia: 75 },
        { nom: 6.25, true: 6.33, ct: 2.0, min: 2.12, max: 4.00, dia: 75 },
        { nom: 8.50, true: 8.59, ct: 2.0, min: 4.12, max: 8.00, dia: 75 },
      ]
    },
    // Vision Ease D28 Bifocals
    {
      brand: 'Vision Ease D28 Poly', mat: 'POLY', idx: 1.586, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 0.50, true: 0.54, ct: 2.0, min: -10.00, max: -6.25, dia: 70, inset: 5.0, drop: 5.0 },
        { nom: 2.25, true: 2.02, ct: 2.0, min: -6.00, max: -4.25, dia: 70, inset: 5.0, drop: 5.0 },
        { nom: 4.25, true: 3.92, ct: 2.0, min: -4.00, max: -2.00, dia: 70, inset: 5.0, drop: 5.0 },
        { nom: 6.25, true: 6.06, ct: 2.0, min: -1.75, max: 2.00, dia: 70, inset: 5.0, drop: 5.0 },
        { nom: 8.25, true: 8.05, ct: 2.0, min: 2.12, max: 6.00, dia: 70, inset: 5.0, drop: 5.0 },
      ]
    },
    // Vision Ease D35 Bifocals
    {
      brand: 'Vision Ease D35 Poly', mat: 'POLY', idx: 1.586, type: 'Bifocal', finished: 0, segW: 35,
      curves: [
        { nom: 2.00, true: 2.03, ct: 2.0, min: -8.00, max: -4.25, dia: 75, inset: 6.5, drop: 4.0 },
        { nom: 4.00, true: 4.07, ct: 2.0, min: -4.00, max: -2.00, dia: 75, inset: 6.5, drop: 4.0 },
        { nom: 6.25, true: 6.33, ct: 2.0, min: -1.75, max: 4.00, dia: 75, inset: 6.5, drop: 4.0 },
      ]
    },
    // Vision Ease Novel Progressive
    {
      brand: 'Vision Ease Novel Prog Poly', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.50, true: 1.31, ct: 2.0, min: -10.00, max: -6.25, dia: 80 },
        { nom: 3.00, true: 2.73, ct: 2.0, min: -6.00, max: -3.25, dia: 80 },
        { nom: 4.00, true: 4.15, ct: 2.0, min: -3.00, max: -1.25, dia: 80 },
        { nom: 5.00, true: 5.37, ct: 2.0, min: -1.00, max: 1.50, dia: 80 },
        { nom: 7.00, true: 6.90, ct: 2.0, min: 1.62, max: 5.00, dia: 80 },
      ]
    },
    // Vision Ease FSV Stock (Finished)
    {
      brand: 'Vision Ease FSV Poly Stock', mat: 'POLY', idx: 1.586, type: 'Single Vision', finished: 1,
      curves: [
        { nom: 0, true: 0, ct: 2.0, min: -6.00, max: 4.00, dia: 75 }, // Stock lens - no true curve needed
      ]
    },
    // Younger Clear Poly SFSV
    {
      brand: 'Younger Clear SFSV Poly', mat: 'POLY', idx: 1.586, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.58, ct: 2.0, min: -10.00, max: -8.25, dia: 75 },
        { nom: 1.25, true: 1.30, ct: 2.0, min: -8.00, max: -6.25, dia: 75 },
        { nom: 2.25, true: 2.31, ct: 2.0, min: -6.00, max: -4.25, dia: 75 },
        { nom: 3.25, true: 3.31, ct: 2.0, min: -4.00, max: -2.25, dia: 75 },
        { nom: 4.25, true: 4.32, ct: 2.0, min: -2.00, max: 1.00, dia: 75 },
        { nom: 5.25, true: 5.31, ct: 2.0, min: 1.12, max: 2.50, dia: 75 },
        { nom: 6.25, true: 6.30, ct: 2.0, min: 2.62, max: 4.50, dia: 75 },
        { nom: 7.25, true: 7.30, ct: 2.0, min: 4.62, max: 6.00, dia: 75 },
        { nom: 8.25, true: 8.28, ct: 2.0, min: 6.12, max: 8.00, dia: 75 },
      ]
    },
    // Younger Transitions Poly SFSV
    {
      brand: 'Younger Transitions SFSV Poly', mat: 'POLY', idx: 1.586, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.50, ct: 2.0, min: -10.00, max: -8.25, dia: 75 },
        { nom: 1.25, true: 1.21, ct: 2.0, min: -8.00, max: -6.25, dia: 75 },
        { nom: 2.25, true: 2.25, ct: 2.0, min: -6.00, max: -4.25, dia: 75 },
        { nom: 3.25, true: 3.25, ct: 2.0, min: -4.00, max: -2.25, dia: 75 },
        { nom: 4.25, true: 4.25, ct: 2.0, min: -2.00, max: 1.00, dia: 75 },
        { nom: 5.25, true: 5.25, ct: 2.0, min: 1.12, max: 2.50, dia: 75 },
        { nom: 6.25, true: 6.25, ct: 2.0, min: 2.62, max: 4.50, dia: 75 },
        { nom: 7.25, true: 7.25, ct: 2.0, min: 4.62, max: 6.00, dia: 75 },
        { nom: 8.25, true: 8.25, ct: 2.0, min: 6.12, max: 8.00, dia: 75 },
      ]
    },
    // Younger NuPolar Poly
    {
      brand: 'Younger NuPolar Poly', mat: 'POLY', idx: 1.586, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.53, ct: 2.0, min: -9.50, max: -8.25, dia: 76 },
        { nom: 1.25, true: 1.26, ct: 2.0, min: -8.00, max: -6.25, dia: 76 },
        { nom: 2.25, true: 2.28, ct: 2.0, min: -6.00, max: -4.25, dia: 76 },
        { nom: 3.25, true: 3.27, ct: 2.0, min: -4.00, max: -2.25, dia: 76 },
        { nom: 4.25, true: 4.28, ct: 2.0, min: -2.00, max: 1.00, dia: 76 },
        { nom: 5.25, true: 5.29, ct: 2.0, min: 1.12, max: 2.50, dia: 76 },
        { nom: 6.25, true: 6.28, ct: 2.0, min: 2.62, max: 4.50, dia: 76 },
        { nom: 8.25, true: 8.27, ct: 2.0, min: 4.62, max: 6.00, dia: 76 },
      ]
    },
    // Younger FT28 Poly Bifocals
    {
      brand: 'Younger FT28 Poly', mat: 'POLY', idx: 1.586, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 2.25, true: 2.23, ct: 2.0, min: -6.25, max: -4.25, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 4.25, true: 4.26, ct: 2.0, min: -4.00, max: -2.00, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 6.25, true: 6.30, ct: 2.0, min: -1.75, max: 2.00, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 8.25, true: 8.30, ct: 2.0, min: 2.12, max: 6.00, dia: 75, inset: 6.0, drop: 5.0 },
      ]
    },
    // Younger FT 7x28 Trifocal Poly
    {
      brand: 'Younger FT 7x28 Trifocal Poly', mat: 'POLY', idx: 1.586, type: 'Trifocal', finished: 0, segW: 28, segD: 7,
      curves: [
        { nom: 4.25, true: 4.20, ct: 2.0, min: -5.00, max: -2.00, dia: 75, inset: 4.0, drop: 4.0 },
        { nom: 6.25, true: 6.21, ct: 2.0, min: -1.75, max: 4.00, dia: 75, inset: 4.0, drop: 4.0 },
      ]
    },
    // Younger Image Progressive Poly
    {
      brand: 'Younger Image Progressive Poly', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.05, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.50, true: 4.32, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.50, true: 6.28, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.50, true: 8.30, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // Younger Clear Plastic (CR-39)
    {
      brand: 'Younger Clear SFSV Plastic', mat: 'CR39', idx: 1.498, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.53, ct: 2.0, min: -10.00, max: -8.25, dia: 76 },
        { nom: 2.00, true: 2.05, ct: 2.0, min: -8.00, max: -5.01, dia: 76 },
        { nom: 3.00, true: 3.05, ct: 2.0, min: -5.00, max: -3.01, dia: 76 },
        { nom: 4.00, true: 4.05, ct: 2.0, min: -3.00, max: -1.01, dia: 76 },
        { nom: 5.00, true: 5.07, ct: 2.0, min: -1.00, max: 1.00, dia: 76 },
        { nom: 6.00, true: 6.07, ct: 2.0, min: 1.12, max: 3.00, dia: 76 },
        { nom: 7.00, true: 7.07, ct: 2.0, min: 3.01, max: 5.00, dia: 76 },
        { nom: 8.00, true: 8.08, ct: 2.0, min: 5.01, max: 8.00, dia: 76 },
      ]
    },
    // Younger Transitions Plastic (CR-39)
    {
      brand: 'Younger Transitions SFSV Plastic', mat: 'CR39', idx: 1.498, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.50, ct: 2.0, min: -10.00, max: -8.25, dia: 75 },
        { nom: 2.00, true: 2.00, ct: 2.0, min: -8.00, max: -5.01, dia: 75 },
        { nom: 3.00, true: 3.00, ct: 2.0, min: -5.00, max: -3.01, dia: 75 },
        { nom: 4.00, true: 4.00, ct: 2.0, min: -3.00, max: -1.01, dia: 75 },
        { nom: 5.00, true: 5.00, ct: 2.0, min: -1.00, max: 1.00, dia: 75 },
        { nom: 6.00, true: 6.00, ct: 2.0, min: 1.12, max: 3.00, dia: 75 },
        { nom: 7.00, true: 7.00, ct: 2.0, min: 3.01, max: 5.00, dia: 75 },
        { nom: 8.00, true: 8.00, ct: 2.0, min: 5.01, max: 8.00, dia: 75 },
      ]
    },
    // Younger NuPolar Plastic (CR-39)
    {
      brand: 'Younger NuPolar Plastic', mat: 'CR39', idx: 1.498, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.53, ct: 2.0, min: -9.50, max: -8.25, dia: 75 },
        { nom: 2.00, true: 2.00, ct: 2.0, min: -8.00, max: -5.01, dia: 75 },
        { nom: 3.00, true: 3.00, ct: 2.0, min: -5.00, max: -3.01, dia: 75 },
        { nom: 4.00, true: 4.00, ct: 2.0, min: -3.00, max: -1.01, dia: 75 },
        { nom: 5.00, true: 5.00, ct: 2.0, min: -1.00, max: 1.00, dia: 75 },
        { nom: 6.00, true: 6.00, ct: 2.0, min: 1.12, max: 3.00, dia: 75 },
        { nom: 7.00, true: 7.00, ct: 2.0, min: 3.01, max: 5.00, dia: 75 },
        { nom: 8.00, true: 8.00, ct: 2.0, min: 5.01, max: 8.00, dia: 75 },
      ]
    },
    // Younger FT28 Plastic Bifocals (CR-39)
    {
      brand: 'Younger FT28 Plastic', mat: 'CR39', idx: 1.498, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 2.25, true: 2.26, ct: 2.0, min: -6.25, max: -4.25, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 4.25, true: 4.28, ct: 2.0, min: -4.00, max: -2.00, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 6.25, true: 6.31, ct: 2.0, min: -1.75, max: 2.00, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 8.25, true: 8.28, ct: 2.0, min: 2.12, max: 6.00, dia: 75, inset: 6.0, drop: 5.0 },
      ]
    },
    // Younger FT 7x28 Trifocal Plastic (CR-39)
    {
      brand: 'Younger FT 7x28 Trifocal Plastic', mat: 'CR39', idx: 1.498, type: 'Trifocal', finished: 0, segW: 28, segD: 7,
      curves: [
        { nom: 4.25, true: 4.20, ct: 2.0, min: -5.00, max: -2.00, dia: 75, inset: 4.0, drop: 4.0 },
        { nom: 6.25, true: 6.21, ct: 2.0, min: -1.75, max: 4.00, dia: 75, inset: 4.0, drop: 4.0 },
      ]
    },
    // Younger Image Progressive Plastic (CR-39)
    {
      brand: 'Younger Image Progressive Plastic', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.05, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.50, true: 4.32, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.50, true: 6.28, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.50, true: 8.30, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // === ESSILOR POLYCARBONATE LINES ===
    // Essilor Clear SFSV Poly
    {
      brand: 'Essilor Clear SFSV Poly', mat: 'POLY', idx: 1.586, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.52, ct: 2.0, min: -10.00, max: -8.25, dia: 75 },
        { nom: 1.50, true: 1.45, ct: 2.0, min: -8.00, max: -6.25, dia: 75 },
        { nom: 2.50, true: 2.44, ct: 2.0, min: -6.00, max: -4.25, dia: 75 },
        { nom: 3.50, true: 3.42, ct: 2.0, min: -4.00, max: -2.25, dia: 75 },
        { nom: 4.50, true: 4.38, ct: 2.0, min: -2.00, max: 1.00, dia: 75 },
        { nom: 5.50, true: 5.37, ct: 2.0, min: 1.12, max: 2.50, dia: 75 },
        { nom: 6.50, true: 6.35, ct: 2.0, min: 2.62, max: 4.50, dia: 75 },
        { nom: 7.50, true: 7.32, ct: 2.0, min: 4.62, max: 6.00, dia: 75 },
        { nom: 8.50, true: 8.30, ct: 2.0, min: 6.12, max: 8.00, dia: 75 },
      ]
    },
    // Essilor Transitions SFSV Poly
    {
      brand: 'Essilor Transitions SFSV Poly', mat: 'POLY', idx: 1.586, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.50, ct: 2.0, min: -10.00, max: -8.25, dia: 75 },
        { nom: 1.50, true: 1.41, ct: 2.0, min: -8.00, max: -6.25, dia: 75 },
        { nom: 2.50, true: 2.38, ct: 2.0, min: -6.00, max: -4.25, dia: 75 },
        { nom: 3.50, true: 3.35, ct: 2.0, min: -4.00, max: -2.25, dia: 75 },
        { nom: 4.50, true: 4.30, ct: 2.0, min: -2.00, max: 1.00, dia: 75 },
        { nom: 5.50, true: 5.29, ct: 2.0, min: 1.12, max: 2.50, dia: 75 },
        { nom: 6.50, true: 6.25, ct: 2.0, min: 2.62, max: 4.50, dia: 75 },
        { nom: 7.50, true: 7.22, ct: 2.0, min: 4.62, max: 6.00, dia: 75 },
        { nom: 8.50, true: 8.20, ct: 2.0, min: 6.12, max: 8.00, dia: 75 },
      ]
    },
    // Essilor Varilux Comfort 2 Poly (Clear)
    {
      brand: 'Essilor Varilux Comfort 2 Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.02, ct: 2.0, min: -9.00, max: -5.01, dia: 78 },
        { nom: 4.00, true: 3.96, ct: 2.0, min: -5.00, max: -1.01, dia: 78 },
        { nom: 6.00, true: 5.95, ct: 2.0, min: -1.00, max: 3.00, dia: 78 },
        { nom: 8.00, true: 7.92, ct: 2.0, min: 3.01, max: 7.00, dia: 78 },
      ]
    },
    // Essilor Varilux Comfort 2 Poly (Transitions)
    {
      brand: 'Essilor Varilux Comfort 2 Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 1.98, ct: 2.0, min: -9.00, max: -5.01, dia: 78 },
        { nom: 4.00, true: 3.89, ct: 2.0, min: -5.00, max: -1.01, dia: 78 },
        { nom: 6.00, true: 5.88, ct: 2.0, min: -1.00, max: 3.00, dia: 78 },
        { nom: 8.00, true: 7.85, ct: 2.0, min: 3.01, max: 7.00, dia: 78 },
      ]
    },
    // Essilor Ovation Poly (Clear)
    {
      brand: 'Essilor Ovation Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.75, ct: 2.0, min: -8.00, max: -4.01, dia: 75 },
        { nom: 3.75, true: 3.73, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 5.75, true: 5.72, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 7.75, true: 7.68, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // Essilor Ovation Poly (Transitions)
    {
      brand: 'Essilor Ovation Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.70, ct: 2.0, min: -8.00, max: -4.01, dia: 75 },
        { nom: 3.75, true: 3.66, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 5.75, true: 5.65, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 7.75, true: 7.61, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // Essilor Natural Poly (Clear)
    {
      brand: 'Essilor Natural Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.05, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.00, true: 4.02, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.98, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.95, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // Essilor Natural Poly (Transitions)
    {
      brand: 'Essilor Natural Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.00, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.00, true: 3.95, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.91, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.88, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // Essilor Smallfit Poly - Short Corridor (Clear)
    {
      brand: 'Essilor Smallfit Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.50, true: 2.44, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.50, true: 4.38, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.50, true: 6.35, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.50, true: 8.30, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // Essilor Smallfit Poly - Short Corridor (Transitions)
    {
      brand: 'Essilor Smallfit Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.50, true: 2.38, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.50, true: 4.30, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.50, true: 6.25, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.50, true: 8.20, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // === ESSILOR CR-39 PLASTIC LINES ===
    // Essilor Clear SFSV Plastic
    {
      brand: 'Essilor Clear SFSV Plastic', mat: 'CR39', idx: 1.498, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.49, ct: 2.0, min: -10.00, max: -8.25, dia: 76 },
        { nom: 1.50, true: 1.46, ct: 2.0, min: -8.00, max: -6.25, dia: 76 },
        { nom: 2.50, true: 2.45, ct: 2.0, min: -6.00, max: -4.25, dia: 76 },
        { nom: 3.50, true: 3.44, ct: 2.0, min: -4.00, max: -2.25, dia: 76 },
        { nom: 4.50, true: 4.41, ct: 2.0, min: -2.00, max: 1.00, dia: 76 },
        { nom: 5.50, true: 5.40, ct: 2.0, min: 1.12, max: 2.50, dia: 76 },
        { nom: 6.50, true: 6.38, ct: 2.0, min: 2.62, max: 4.50, dia: 76 },
        { nom: 7.50, true: 7.35, ct: 2.0, min: 4.62, max: 6.00, dia: 76 },
        { nom: 8.50, true: 8.33, ct: 2.0, min: 6.12, max: 8.00, dia: 76 },
      ]
    },
    // Essilor Transitions SFSV Plastic
    {
      brand: 'Essilor Transitions SFSV Plastic', mat: 'CR39', idx: 1.498, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.45, ct: 2.0, min: -10.00, max: -8.25, dia: 75 },
        { nom: 1.50, true: 1.40, ct: 2.0, min: -8.00, max: -6.25, dia: 75 },
        { nom: 2.50, true: 2.38, ct: 2.0, min: -6.00, max: -4.25, dia: 75 },
        { nom: 3.50, true: 3.36, ct: 2.0, min: -4.00, max: -2.25, dia: 75 },
        { nom: 4.50, true: 4.34, ct: 2.0, min: -2.00, max: 1.00, dia: 75 },
        { nom: 5.50, true: 5.32, ct: 2.0, min: 1.12, max: 2.50, dia: 75 },
        { nom: 6.50, true: 6.30, ct: 2.0, min: 2.62, max: 4.50, dia: 75 },
        { nom: 7.50, true: 7.27, ct: 2.0, min: 4.62, max: 6.00, dia: 75 },
        { nom: 8.50, true: 8.25, ct: 2.0, min: 6.12, max: 8.00, dia: 75 },
      ]
    },
    // Essilor Varilux Comfort 2 Plastic (Clear)
    {
      brand: 'Essilor Varilux Comfort 2 Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.00, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 3.98, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 5.97, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.94, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // Essilor Varilux Comfort 2 Plastic (Transitions)
    {
      brand: 'Essilor Varilux Comfort 2 Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 1.95, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 3.92, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 5.90, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.87, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // Essilor Ovation Plastic (Clear)
    {
      brand: 'Essilor Ovation Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.78, ct: 2.0, min: -8.00, max: -4.01, dia: 80 },
        { nom: 3.75, true: 3.76, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 5.75, true: 5.74, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 7.75, true: 7.70, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // Essilor Ovation Plastic (Transitions)
    {
      brand: 'Essilor Ovation Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.72, ct: 2.0, min: -8.00, max: -4.01, dia: 80 },
        { nom: 3.75, true: 3.69, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 5.75, true: 5.67, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 7.75, true: 7.62, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // Essilor Natural Plastic (Clear)
    {
      brand: 'Essilor Natural Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.08, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 4.05, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 6.00, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.98, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // Essilor Natural Plastic (Transitions)
    {
      brand: 'Essilor Natural Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.02, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 3.98, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 5.92, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.90, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // Essilor Smallfit Plastic - Short Corridor (Clear)
    {
      brand: 'Essilor Smallfit Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.50, true: 2.48, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.50, true: 4.44, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.50, true: 6.40, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.50, true: 8.35, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // Essilor Smallfit Plastic - Short Corridor (Transitions)
    {
      brand: 'Essilor Smallfit Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.50, true: 2.40, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.50, true: 4.36, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.50, true: 6.30, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.50, true: 8.25, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // === SOLA/ZEISS POLYCARBONATE LINES ===
    // SOLA Clear SFSV Poly
    {
      brand: 'SOLA Clear SFSV Poly', mat: 'POLY', idx: 1.586, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.53, ct: 2.0, min: -10.00, max: -8.25, dia: 75 },
        { nom: 1.25, true: 1.22, ct: 2.0, min: -8.00, max: -6.25, dia: 75 },
        { nom: 2.00, true: 2.01, ct: 2.0, min: -6.00, max: -4.25, dia: 75 },
        { nom: 3.00, true: 2.92, ct: 2.0, min: -4.00, max: -2.25, dia: 75 },
        { nom: 4.00, true: 4.05, ct: 2.0, min: -2.00, max: 1.00, dia: 75 },
        { nom: 5.00, true: 5.03, ct: 2.0, min: 1.12, max: 2.50, dia: 75 },
        { nom: 6.00, true: 5.92, ct: 2.0, min: 2.62, max: 4.50, dia: 75 },
        { nom: 7.00, true: 6.94, ct: 2.0, min: 4.62, max: 6.00, dia: 75 },
        { nom: 8.00, true: 7.91, ct: 2.0, min: 6.12, max: 8.00, dia: 75 },
      ]
    },
    // SOLA Transitions SFSV Poly
    {
      brand: 'SOLA Transitions SFSV Poly', mat: 'POLY', idx: 1.586, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.50, ct: 2.0, min: -10.00, max: -8.25, dia: 75 },
        { nom: 1.25, true: 1.15, ct: 2.0, min: -8.00, max: -6.25, dia: 75 },
        { nom: 2.00, true: 1.95, ct: 2.0, min: -6.00, max: -4.25, dia: 75 },
        { nom: 3.00, true: 2.85, ct: 2.0, min: -4.00, max: -2.25, dia: 75 },
        { nom: 4.00, true: 3.98, ct: 2.0, min: -2.00, max: 1.00, dia: 75 },
        { nom: 5.00, true: 4.95, ct: 2.0, min: 1.12, max: 2.50, dia: 75 },
        { nom: 6.00, true: 5.85, ct: 2.0, min: 2.62, max: 4.50, dia: 75 },
        { nom: 7.00, true: 6.88, ct: 2.0, min: 4.62, max: 6.00, dia: 75 },
        { nom: 8.00, true: 7.85, ct: 2.0, min: 6.12, max: 8.00, dia: 75 },
      ]
    },
    // SOLA VIP Poly (Clear)
    {
      brand: 'SOLA VIP Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.03, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.00, true: 3.98, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.91, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.88, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA VIP Poly (Transitions)
    {
      brand: 'SOLA VIP Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 1.98, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.00, true: 3.90, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.85, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.80, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA XL Poly (Clear)
    {
      brand: 'SOLA XL Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.78, ct: 2.0, min: -8.00, max: -4.01, dia: 75 },
        { nom: 3.75, true: 3.75, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 5.75, true: 5.70, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 7.75, true: 7.64, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA XL Poly (Transitions)
    {
      brand: 'SOLA XL Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.72, ct: 2.0, min: -8.00, max: -4.01, dia: 75 },
        { nom: 3.75, true: 3.68, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 5.75, true: 5.62, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 7.75, true: 7.58, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // Zeiss Gradal RD Poly (Clear)
    {
      brand: 'Zeiss Gradal RD Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.50, true: 2.45, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.50, true: 4.41, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.50, true: 6.38, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
      ]
    },
    // Zeiss Gradal RD Poly (Transitions)
    {
      brand: 'Zeiss Gradal RD Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.50, true: 2.40, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.50, true: 4.35, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.50, true: 6.31, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
      ]
    },
    // SOLA Percepta Poly (Clear)
    {
      brand: 'SOLA Percepta Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.05, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.00, true: 4.01, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.96, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.92, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA Percepta Poly (Transitions)
    {
      brand: 'SOLA Percepta Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.00, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.00, true: 3.95, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.90, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.85, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA SolaMax Poly (Clear)
    {
      brand: 'SOLA SolaMax Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.01, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.00, true: 3.95, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.89, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.82, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA SolaMax Poly (Transitions)
    {
      brand: 'SOLA SolaMax Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 1.95, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.00, true: 3.88, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.82, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.75, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA Sola One Poly (Clear)
    {
      brand: 'SOLA Sola One Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.74, ct: 2.0, min: -8.00, max: -4.01, dia: 75 },
        { nom: 3.75, true: 3.70, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 5.75, true: 5.68, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 7.75, true: 7.60, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA Sola One Poly (Transitions)
    {
      brand: 'SOLA Sola One Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.68, ct: 2.0, min: -8.00, max: -4.01, dia: 75 },
        { nom: 3.75, true: 3.63, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 5.75, true: 5.60, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 7.75, true: 7.52, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA Easy Adapt Poly (Clear)
    {
      brand: 'SOLA Easy Adapt Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.05, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.00, true: 4.01, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.96, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.92, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA Easy Adapt Poly (Transitions)
    {
      brand: 'SOLA Easy Adapt Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.00, ct: 2.0, min: -9.00, max: -5.01, dia: 75 },
        { nom: 4.00, true: 3.95, ct: 2.0, min: -5.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.90, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.85, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA Easy View Poly (Clear)
    {
      brand: 'SOLA Easy View Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.25, true: 2.28, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.25, true: 4.26, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.25, true: 6.22, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.25, true: 8.18, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // SOLA Easy View Poly (Transitions)
    {
      brand: 'SOLA Easy View Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.25, true: 2.23, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.25, true: 4.20, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.25, true: 6.15, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.25, true: 8.10, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // AO Compact Poly - Short Corridor (Clear)
    {
      brand: 'AO Compact Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.73, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 3.75, true: 3.69, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 5.75, true: 5.67, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 7.75, true: 7.62, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // AO Compact Poly - Short Corridor (Transitions)
    {
      brand: 'AO Compact Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.68, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 3.75, true: 3.62, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 5.75, true: 5.59, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 7.75, true: 7.53, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // AO Compact Ultra Poly - Ultra Short Corridor (Clear)
    {
      brand: 'AO Compact Ultra Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 1.95, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.00, true: 3.92, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.90, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.85, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // AO Compact Ultra Poly - Ultra Short Corridor (Transitions)
    {
      brand: 'AO Compact Ultra Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 1.90, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.00, true: 3.85, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.00, true: 5.82, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.00, true: 7.78, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // Younger Adage Poly - Short Corridor (Clear)
    {
      brand: 'Younger Adage Poly Clear', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.25, true: 2.31, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.25, true: 4.32, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.25, true: 6.30, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.25, true: 8.28, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // Younger Adage Poly - Short Corridor (Transitions)
    {
      brand: 'Younger Adage Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.25, true: 2.25, ct: 2.0, min: -9.00, max: -4.01, dia: 75 },
        { nom: 4.25, true: 4.25, ct: 2.0, min: -4.00, max: -1.01, dia: 75 },
        { nom: 6.25, true: 6.25, ct: 2.0, min: -1.00, max: 3.00, dia: 75 },
        { nom: 8.25, true: 8.25, ct: 2.0, min: 3.01, max: 7.00, dia: 75 },
      ]
    },
    // === SOLA/ZEISS CR-39 PLASTIC LINES ===
    // SOLA Clear SFSV Plastic
    {
      brand: 'SOLA Clear SFSV Plastic', mat: 'CR39', idx: 1.498, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.50, ct: 2.0, min: -10.00, max: -8.25, dia: 76 },
        { nom: 1.25, true: 1.25, ct: 2.0, min: -8.00, max: -6.25, dia: 76 },
        { nom: 2.00, true: 2.04, ct: 2.0, min: -6.00, max: -4.25, dia: 76 },
        { nom: 3.00, true: 3.04, ct: 2.0, min: -4.00, max: -2.25, dia: 76 },
        { nom: 4.00, true: 4.06, ct: 2.0, min: -2.00, max: 1.00, dia: 76 },
        { nom: 5.00, true: 5.08, ct: 2.0, min: 1.12, max: 2.50, dia: 76 },
        { nom: 6.00, true: 6.07, ct: 2.0, min: 2.62, max: 4.50, dia: 76 },
        { nom: 7.00, true: 7.08, ct: 2.0, min: 4.62, max: 6.00, dia: 76 },
        { nom: 8.00, true: 8.08, ct: 2.0, min: 6.12, max: 8.00, dia: 76 },
      ]
    },
    // SOLA Transitions SFSV Plastic
    {
      brand: 'SOLA Transitions SFSV Plastic', mat: 'CR39', idx: 1.498, type: 'Single Vision', finished: 0,
      curves: [
        { nom: 0.50, true: 0.46, ct: 2.0, min: -10.00, max: -8.25, dia: 75 },
        { nom: 1.25, true: 1.18, ct: 2.0, min: -8.00, max: -6.25, dia: 75 },
        { nom: 2.00, true: 1.98, ct: 2.0, min: -6.00, max: -4.25, dia: 75 },
        { nom: 3.00, true: 2.95, ct: 2.0, min: -4.00, max: -2.25, dia: 75 },
        { nom: 4.00, true: 3.98, ct: 2.0, min: -2.00, max: 1.00, dia: 75 },
        { nom: 5.00, true: 4.98, ct: 2.0, min: 1.12, max: 2.50, dia: 75 },
        { nom: 6.00, true: 5.98, ct: 2.0, min: 2.62, max: 4.50, dia: 75 },
        { nom: 7.00, true: 6.98, ct: 2.0, min: 4.62, max: 6.00, dia: 75 },
        { nom: 8.00, true: 7.98, ct: 2.0, min: 6.12, max: 8.00, dia: 75 },
      ]
    },
    // SOLA VIP Plastic (Clear)
    {
      brand: 'SOLA VIP Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.08, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 4.05, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 6.00, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.96, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA VIP Plastic (Transitions)
    {
      brand: 'SOLA VIP Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.02, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 3.98, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 5.92, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.90, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA XL Plastic (Clear)
    {
      brand: 'SOLA XL Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.81, ct: 2.0, min: -8.00, max: -4.01, dia: 80 },
        { nom: 3.75, true: 3.78, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 5.75, true: 5.75, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 7.75, true: 7.69, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA XL Plastic (Transitions)
    {
      brand: 'SOLA XL Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.75, ct: 2.0, min: -8.00, max: -4.01, dia: 80 },
        { nom: 3.75, true: 3.72, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 5.75, true: 5.68, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 7.75, true: 7.62, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // Zeiss Gradal RD Plastic (Clear)
    {
      brand: 'Zeiss Gradal RD Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.50, true: 2.48, ct: 2.0, min: -9.00, max: -4.01, dia: 80 },
        { nom: 4.50, true: 4.45, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 6.50, true: 6.42, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
      ]
    },
    // Zeiss Gradal RD Plastic (Transitions)
    {
      brand: 'Zeiss Gradal RD Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.50, true: 2.42, ct: 2.0, min: -9.00, max: -4.01, dia: 80 },
        { nom: 4.50, true: 4.38, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 6.50, true: 6.35, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
      ]
    },
    // SOLA Percepta Plastic (Clear)
    {
      brand: 'SOLA Percepta Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.10, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 4.06, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 6.02, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 8.00, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA Percepta Plastic (Transitions)
    {
      brand: 'SOLA Percepta Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.04, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 4.00, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 5.94, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.92, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA SolaMax Plastic (Clear)
    {
      brand: 'SOLA SolaMax Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.05, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 4.01, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 5.96, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.90, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA SolaMax Plastic (Transitions)
    {
      brand: 'SOLA SolaMax Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.00, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 3.94, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 5.90, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.82, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA Sola One Plastic (Clear)
    {
      brand: 'SOLA Sola One Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.78, ct: 2.0, min: -8.00, max: -4.01, dia: 80 },
        { nom: 3.75, true: 3.74, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 5.75, true: 5.72, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 7.75, true: 7.65, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA Sola One Plastic (Transitions)
    {
      brand: 'SOLA Sola One Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.72, ct: 2.0, min: -8.00, max: -4.01, dia: 80 },
        { nom: 3.75, true: 3.68, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 5.75, true: 5.64, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 7.75, true: 7.58, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA Easy Adapt Plastic (Clear)
    {
      brand: 'SOLA Easy Adapt Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.10, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 4.06, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 6.01, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.98, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA Easy Adapt Plastic (Transitions)
    {
      brand: 'SOLA Easy Adapt Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.04, ct: 2.0, min: -9.00, max: -5.01, dia: 80 },
        { nom: 4.00, true: 4.00, ct: 2.0, min: -5.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 5.95, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.91, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA Easy View Plastic (Clear)
    {
      brand: 'SOLA Easy View Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.25, true: 2.31, ct: 2.0, min: -9.00, max: -4.01, dia: 80 },
        { nom: 4.25, true: 4.28, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 6.25, true: 6.24, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.25, true: 8.20, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // SOLA Easy View Plastic (Transitions)
    {
      brand: 'SOLA Easy View Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.25, true: 2.25, ct: 2.0, min: -9.00, max: -4.01, dia: 80 },
        { nom: 4.25, true: 4.22, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 6.25, true: 6.18, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.25, true: 8.12, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // AO Compact Plastic - Short Corridor (Clear)
    {
      brand: 'AO Compact Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.81, ct: 2.0, min: -9.00, max: -4.01, dia: 80 },
        { nom: 3.75, true: 3.78, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 5.75, true: 5.75, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 7.75, true: 7.69, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // AO Compact Plastic - Short Corridor (Transitions)
    {
      brand: 'AO Compact Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 1.75, true: 1.75, ct: 2.0, min: -9.00, max: -4.01, dia: 80 },
        { nom: 3.75, true: 3.72, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 5.75, true: 5.68, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 7.75, true: 7.62, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // AO Compact Ultra Plastic - Ultra Short Corridor (Clear)
    {
      brand: 'AO Compact Ultra Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.05, ct: 2.0, min: -9.00, max: -4.01, dia: 80 },
        { nom: 4.00, true: 4.02, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 5.98, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.92, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // AO Compact Ultra Plastic - Ultra Short Corridor (Transitions)
    {
      brand: 'AO Compact Ultra Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.00, true: 2.00, ct: 2.0, min: -9.00, max: -4.01, dia: 80 },
        { nom: 4.00, true: 3.96, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 6.00, true: 5.92, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.00, true: 7.85, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // Younger Adage Plastic - Short Corridor (Clear)
    {
      brand: 'Younger Adage Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.25, true: 2.37, ct: 2.0, min: -9.00, max: -4.01, dia: 80 },
        { nom: 4.25, true: 4.38, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 6.25, true: 6.31, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.25, true: 8.28, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // Younger Adage Plastic - Short Corridor (Transitions)
    {
      brand: 'Younger Adage Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Progressive', finished: 0,
      curves: [
        { nom: 2.25, true: 2.31, ct: 2.0, min: -9.00, max: -4.01, dia: 80 },
        { nom: 4.25, true: 4.32, ct: 2.0, min: -4.00, max: -1.01, dia: 80 },
        { nom: 6.25, true: 6.25, ct: 2.0, min: -1.00, max: 3.00, dia: 80 },
        { nom: 8.25, true: 8.20, ct: 2.0, min: 3.01, max: 7.00, dia: 80 },
      ]
    },
    // === SOLA MULTIFOCAL LINES ===
    // SOLA FT28 Poly Bifocals (Clear)
    {
      brand: 'SOLA FT28 Poly Clear', mat: 'POLY', idx: 1.586, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 2.00, true: 2.03, ct: 2.0, min: -6.00, max: -4.25, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 4.00, true: 4.05, ct: 2.0, min: -4.00, max: -2.00, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 6.00, true: 5.92, ct: 2.0, min: -1.75, max: 2.00, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 8.00, true: 7.91, ct: 2.0, min: 2.12, max: 6.00, dia: 75, inset: 5.0, drop: 5.0 },
      ]
    },
    // SOLA FT28 Poly Bifocals (Transitions)
    {
      brand: 'SOLA FT28 Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 2.00, true: 1.95, ct: 2.0, min: -6.00, max: -4.25, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 4.00, true: 3.98, ct: 2.0, min: -4.00, max: -2.00, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 6.00, true: 5.85, ct: 2.0, min: -1.75, max: 2.00, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 8.00, true: 7.85, ct: 2.0, min: 2.12, max: 6.00, dia: 75, inset: 5.0, drop: 5.0 },
      ]
    },
    // SOLA FT28 Plastic Bifocals (Clear)
    {
      brand: 'SOLA FT28 Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 2.00, true: 2.04, ct: 2.0, min: -6.00, max: -4.25, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 4.00, true: 4.06, ct: 2.0, min: -4.00, max: -2.00, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 6.00, true: 6.07, ct: 2.0, min: -1.75, max: 2.00, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 8.00, true: 8.08, ct: 2.0, min: 2.12, max: 6.00, dia: 75, inset: 5.0, drop: 5.0 },
      ]
    },
    // SOLA FT28 Plastic Bifocals (Transitions)
    {
      brand: 'SOLA FT28 Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 2.00, true: 1.98, ct: 2.0, min: -6.00, max: -4.25, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 4.00, true: 3.98, ct: 2.0, min: -4.00, max: -2.00, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 6.00, true: 5.98, ct: 2.0, min: -1.75, max: 2.00, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 8.00, true: 7.98, ct: 2.0, min: 2.12, max: 6.00, dia: 75, inset: 5.0, drop: 5.0 },
      ]
    },
    // SOLA FT 7x28 Trifocal Plastic (Clear)
    {
      brand: 'SOLA FT 7x28 Trifocal Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Trifocal', finished: 0, segW: 28, segD: 7,
      curves: [
        { nom: 4.00, true: 4.06, ct: 2.0, min: -5.00, max: -2.00, dia: 75, inset: 4.5, drop: 4.0 },
        { nom: 6.00, true: 6.07, ct: 2.0, min: -1.75, max: 4.00, dia: 75, inset: 4.5, drop: 4.0 },
      ]
    },
    // SOLA FT 7x28 Trifocal Plastic (Transitions)
    {
      brand: 'SOLA FT 7x28 Trifocal Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Trifocal', finished: 0, segW: 28, segD: 7,
      curves: [
        { nom: 4.00, true: 3.98, ct: 2.0, min: -5.00, max: -2.00, dia: 75, inset: 4.5, drop: 4.0 },
        { nom: 6.00, true: 5.98, ct: 2.0, min: -1.75, max: 4.00, dia: 75, inset: 4.5, drop: 4.0 },
      ]
    },
    // === X-CEL OPTICAL MULTIFOCAL LINES ===
    // X-Cel Aris FT28 Trivex (Clear)
    {
      brand: 'X-Cel Aris FT28 Trivex Clear', mat: 'TRIVEX', idx: 1.530, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 2.00, true: 2.02, ct: 2.0, min: -6.00, max: -4.25, dia: 75, inset: 5.5, drop: 5.0 },
        { nom: 4.00, true: 4.03, ct: 2.0, min: -4.00, max: -2.00, dia: 75, inset: 5.5, drop: 5.0 },
        { nom: 6.00, true: 5.98, ct: 2.0, min: -1.75, max: 2.00, dia: 75, inset: 5.5, drop: 5.0 },
        { nom: 8.00, true: 7.95, ct: 2.0, min: 2.12, max: 6.00, dia: 75, inset: 5.5, drop: 5.0 },
      ]
    },
    // X-Cel Aris FT28 Trivex (Transitions)
    {
      brand: 'X-Cel Aris FT28 Trivex Transitions', mat: 'TRIVEX', idx: 1.530, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 2.00, true: 1.96, ct: 2.0, min: -6.00, max: -4.25, dia: 75, inset: 5.5, drop: 5.0 },
        { nom: 4.00, true: 3.96, ct: 2.0, min: -4.00, max: -2.00, dia: 75, inset: 5.5, drop: 5.0 },
        { nom: 6.00, true: 5.91, ct: 2.0, min: -1.75, max: 2.00, dia: 75, inset: 5.5, drop: 5.0 },
        { nom: 8.00, true: 7.88, ct: 2.0, min: 2.12, max: 6.00, dia: 75, inset: 5.5, drop: 5.0 },
      ]
    },
    // X-Cel FT28 Poly (Clear)
    {
      brand: 'X-Cel FT28 Poly Clear', mat: 'POLY', idx: 1.586, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 2.00, true: 2.05, ct: 2.0, min: -6.00, max: -4.25, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 4.00, true: 4.08, ct: 2.0, min: -4.00, max: -2.00, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 6.00, true: 6.02, ct: 2.0, min: -1.75, max: 2.00, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 8.00, true: 8.01, ct: 2.0, min: 2.12, max: 6.00, dia: 75, inset: 6.0, drop: 5.0 },
      ]
    },
    // X-Cel FT28 Poly (Transitions)
    {
      brand: 'X-Cel FT28 Poly Transitions', mat: 'POLY', idx: 1.586, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 2.00, true: 1.99, ct: 2.0, min: -6.00, max: -4.25, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 4.00, true: 4.01, ct: 2.0, min: -4.00, max: -2.00, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 6.00, true: 5.95, ct: 2.0, min: -1.75, max: 2.00, dia: 75, inset: 6.0, drop: 5.0 },
        { nom: 8.00, true: 7.94, ct: 2.0, min: 2.12, max: 6.00, dia: 75, inset: 6.0, drop: 5.0 },
      ]
    },
    // X-Cel FT28 Plastic (Clear)
    {
      brand: 'X-Cel FT28 Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 0.50, true: 0.53, ct: 2.0, min: -10.00, max: -7.25, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 2.00, true: 2.05, ct: 2.0, min: -7.00, max: -4.25, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 4.00, true: 4.05, ct: 2.0, min: -4.00, max: -2.25, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 6.00, true: 6.07, ct: 2.0, min: -2.00, max: 2.00, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 8.00, true: 8.08, ct: 2.0, min: 2.25, max: 5.00, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 10.00, true: 10.12, ct: 2.0, min: 5.12, max: 8.00, dia: 71, inset: 5.0, drop: 5.0 },
      ]
    },
    // X-Cel FT28 Plastic (Transitions)
    {
      brand: 'X-Cel FT28 Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Bifocal', finished: 0, segW: 28,
      curves: [
        { nom: 2.00, true: 2.00, ct: 2.0, min: -7.00, max: -4.25, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 4.00, true: 4.00, ct: 2.0, min: -4.00, max: -2.25, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 6.00, true: 6.00, ct: 2.0, min: -2.00, max: 2.00, dia: 75, inset: 5.0, drop: 5.0 },
        { nom: 8.00, true: 8.00, ct: 2.0, min: 2.25, max: 5.00, dia: 75, inset: 5.0, drop: 5.0 },
      ]
    },
    // X-Cel FT 7x28 Trifocal Plastic (Clear)
    {
      brand: 'X-Cel FT 7x28 Trifocal Plastic Clear', mat: 'CR39', idx: 1.498, type: 'Trifocal', finished: 0, segW: 28, segD: 7,
      curves: [
        { nom: 4.00, true: 4.05, ct: 2.0, min: -5.00, max: -2.00, dia: 75, inset: 4.0, drop: 4.0 },
        { nom: 6.00, true: 6.07, ct: 2.0, min: -1.75, max: 4.00, dia: 75, inset: 4.0, drop: 4.0 },
      ]
    },
    // X-Cel FT 7x28 Trifocal Plastic (Transitions)
    {
      brand: 'X-Cel FT 7x28 Trifocal Plastic Transitions', mat: 'CR39', idx: 1.498, type: 'Trifocal', finished: 0, segW: 28, segD: 7,
      curves: [
        { nom: 4.00, true: 4.00, ct: 2.0, min: -5.00, max: -2.00, dia: 75, inset: 4.0, drop: 4.0 },
        { nom: 6.00, true: 6.00, ct: 2.0, min: -1.75, max: 4.00, dia: 75, inset: 4.0, drop: 4.0 },
      ]
    },
  ];

  let familiesInserted = 0;
  let curvesInserted = 0;

  for (const f of families) {
    // Check for duplicate
    const exists = checkExists.get([f.brand, f.mat]);
    if (exists) {
      console.log(`[SKIP] ${f.brand} (${f.mat}) already exists`);
      continue;
    }

    // Insert family
    insertFamily.run([f.brand, f.mat, f.idx, f.type || null, f.finished || 0, f.segW || null, f.segD || null]);
    const famId = db.exec('SELECT last_insert_rowid() as id;')[0].values[0][0] as number;
    familiesInserted++;

    // Insert curves
    for (const c of f.curves) {
      insertCurve.run([
        famId, c.nom, c.true, c.ct, c.min, c.max,
        c.dia || null, c.inset || null, c.drop || null
      ]);
      insertCurve.reset();
      curvesInserted++;
    }
    insertFamily.reset();
    console.log(`[INSERT] ${f.brand}: ${f.curves.length} curves`);
  }

  // Save database
  const data = db.export();
  fs.writeFileSync(dbPath, Buffer.from(data));
  console.log(`\n[COMPLETE] Inserted ${familiesInserted} families, ${curvesInserted} curves`);
  console.log(`[DB] Saved to ${dbPath}`);
}

main().catch(err => {
  console.error('[ERROR]', err);
  process.exit(1);
});
