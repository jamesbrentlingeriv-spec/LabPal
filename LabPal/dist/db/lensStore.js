"use strict";
/**
 * Lens Store - Persistent Lens Catalog using SQLite (sql.js)
 *
 * Manages lens families and their base curve variants with RX range mapping.
 * Two tables:
 *   - lens_families: groups related curve options under one product
 *   - lens_curves: individual base curve options with RX range constraints
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.LensStore = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
class LensStore {
    constructor(dbPath) {
        this.db = null;
        this.dbPath = dbPath || path.join(__dirname, '..', '..', 'data', 'labpal.db');
    }
    static getInstance() {
        if (!LensStore.instance)
            LensStore.instance = new LensStore();
        return LensStore.instance;
    }
    async initialize() {
        const initSqlJs = require('sql.js');
        const SQL = await initSqlJs();
        const dir = path.dirname(this.dbPath);
        if (!fs.existsSync(dir))
            fs.mkdirSync(dir, { recursive: true });
        let buffer;
        try {
            if (fs.existsSync(this.dbPath))
                buffer = fs.readFileSync(this.dbPath);
        }
        catch (e) { }
        this.db = new SQL.Database(buffer);
        this.db.run('PRAGMA journal_mode=WAL;');
        // lens_families table
        this.db.run(`
      CREATE TABLE IF NOT EXISTS lens_families (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        brand_name TEXT NOT NULL,
        material_type TEXT NOT NULL,
        refractive_index REAL NOT NULL
      );
    `);
        // lens_curves table with RX range mapping
        this.db.run(`
      CREATE TABLE IF NOT EXISTS lens_curves (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        family_id INTEGER NOT NULL,
        nominal_base_curve REAL NOT NULL,
        true_base_curve REAL NOT NULL,
        center_thickness_blank REAL NOT NULL,
        rx_range_min REAL NOT NULL,
        rx_range_max REAL NOT NULL,
        FOREIGN KEY (family_id) REFERENCES lens_families(id)
      );
    `);
        const count = this.db.exec('SELECT COUNT(*) as cnt FROM lens_families;');
        if (count.length === 0 || count[0].values[0][0] === 0) {
            this.seedDefaults();
        }
        this.save();
    }
    seedDefaults() {
        const families = [
            {
                brand: 'Essilor CR-39 SV', mat: 'CR39', idx: 1.498,
                curves: [
                    { nominal: 2.00, truebc: 2.06, ct: 2.0, min: -20.00, max: -6.01 },
                    { nominal: 4.00, truebc: 4.06, ct: 2.0, min: -6.00, max: -2.01 },
                    { nominal: 6.00, truebc: 6.12, ct: 2.0, min: -2.00, max: +1.99 },
                    { nominal: 8.00, truebc: 8.19, ct: 2.0, min: +2.00, max: +6.00 },
                    { nominal: 10.00, truebc: 10.25, ct: 2.0, min: +6.01, max: +20.00 },
                ]
            },
            {
                brand: 'Pal Poly Premium SV', mat: 'POLY', idx: 1.586,
                curves: [
                    { nominal: 2.00, truebc: 2.06, ct: 2.2, min: -20.00, max: -6.01 },
                    { nominal: 4.00, truebc: 4.06, ct: 2.2, min: -6.00, max: -2.01 },
                    { nominal: 6.00, truebc: 6.12, ct: 2.2, min: -2.00, max: +1.99 },
                    { nominal: 8.00, truebc: 8.19, ct: 2.2, min: +2.00, max: +6.00 },
                    { nominal: 10.00, truebc: 10.25, ct: 2.2, min: +6.01, max: +20.00 },
                ]
            },
            {
                brand: 'Trivex SV', mat: 'TRIVEX', idx: 1.530,
                curves: [
                    { nominal: 2.00, truebc: 2.06, ct: 1.8, min: -20.00, max: -6.01 },
                    { nominal: 4.00, truebc: 4.06, ct: 1.8, min: -6.00, max: -2.01 },
                    { nominal: 6.00, truebc: 6.12, ct: 1.8, min: -2.00, max: +1.99 },
                    { nominal: 8.00, truebc: 8.19, ct: 1.8, min: +2.00, max: +6.00 },
                    { nominal: 10.00, truebc: 10.25, ct: 1.8, min: +6.01, max: +20.00 },
                ]
            },
            {
                brand: 'Hi-Index 1.67 SV', mat: 'HI-INDEX-1.67', idx: 1.670,
                curves: [
                    { nominal: 2.00, truebc: 2.06, ct: 1.5, min: -20.00, max: -6.01 },
                    { nominal: 4.00, truebc: 4.06, ct: 1.5, min: -6.00, max: -2.01 },
                    { nominal: 6.00, truebc: 6.12, ct: 1.5, min: -2.00, max: +1.99 },
                    { nominal: 8.00, truebc: 8.19, ct: 1.5, min: +2.00, max: +6.00 },
                    { nominal: 10.00, truebc: 10.25, ct: 1.5, min: +6.01, max: +20.00 },
                ]
            },
            {
                brand: 'Hi-Index 1.74 SV', mat: 'HI-INDEX-1.74', idx: 1.740,
                curves: [
                    { nominal: 2.00, truebc: 2.06, ct: 1.3, min: -20.00, max: -6.01 },
                    { nominal: 4.00, truebc: 4.06, ct: 1.3, min: -6.00, max: -2.01 },
                    { nominal: 6.00, truebc: 6.12, ct: 1.3, min: -2.00, max: +1.99 },
                    { nominal: 8.00, truebc: 8.19, ct: 1.3, min: +2.00, max: +6.00 },
                    { nominal: 10.00, truebc: 10.25, ct: 1.3, min: +6.01, max: +20.00 },
                ]
            },
        ];
        const insertFamily = this.db.prepare('INSERT INTO lens_families (brand_name, material_type, refractive_index) VALUES (?, ?, ?)');
        const insertCurve = this.db.prepare('INSERT INTO lens_curves (family_id, nominal_base_curve, true_base_curve, center_thickness_blank, rx_range_min, rx_range_max) VALUES (?, ?, ?, ?, ?, ?)');
        for (const f of families) {
            insertFamily.run([f.brand, f.mat, f.idx]);
            const famId = this.db.exec('SELECT last_insert_rowid() as id;')[0].values[0][0];
            for (const c of f.curves) {
                insertCurve.run([famId, c.nominal, c.truebc, c.ct, c.min, c.max]);
                insertCurve.reset();
            }
            insertFamily.reset();
        }
        console.log(`[DB] Seeded ${families.length} lens families with RX-range curve mapping`);
    }
    save() {
        if (!this.db)
            return;
        const data = this.db.export();
        fs.writeFileSync(this.dbPath, Buffer.from(data));
    }
    // ---- Lens Families ----
    getAllFamilies() {
        if (!this.db)
            return [];
        const results = this.db.exec('SELECT * FROM lens_families ORDER BY brand_name ASC;');
        if (results.length === 0)
            return [];
        return results[0].values.map(row => ({
            id: row[0],
            brand_name: row[1],
            material_type: row[2],
            refractive_index: row[3],
        }));
    }
    getFamilyById(id) {
        if (!this.db)
            return undefined;
        const results = this.db.exec(`SELECT * FROM lens_families WHERE id = ${id};`);
        if (results.length === 0 || results[0].values.length === 0)
            return undefined;
        const r = results[0].values[0];
        return { id: r[0], brand_name: r[1], material_type: r[2], refractive_index: r[3] };
    }
    createFamily(data) {
        if (!this.db)
            throw new Error('DB not initialized');
        this.db.run('INSERT INTO lens_families (brand_name, material_type, refractive_index) VALUES (?, ?, ?)', [data.brand_name, data.material_type, data.refractive_index]);
        this.save();
        const id = this.db.exec('SELECT last_insert_rowid() as id;')[0].values[0][0];
        return this.getFamilyById(id);
    }
    // ---- Lens Curves ----
    getCurvesByFamily(familyId) {
        if (!this.db)
            return [];
        const results = this.db.exec(`SELECT * FROM lens_curves WHERE family_id = ${familyId} ORDER BY nominal_base_curve ASC;`);
        if (results.length === 0)
            return [];
        return results[0].values.map(r => ({
            id: r[0], family_id: r[1], nominal_base_curve: r[2],
            true_base_curve: r[3], center_thickness_blank: r[4],
            rx_range_min: r[5], rx_range_max: r[6],
        }));
    }
    createCurve(data) {
        if (!this.db)
            throw new Error('DB not initialized');
        this.db.run('INSERT INTO lens_curves (family_id, nominal_base_curve, true_base_curve, center_thickness_blank, rx_range_min, rx_range_max) VALUES (?, ?, ?, ?, ?, ?)', [data.family_id, data.nominal_base_curve, data.true_base_curve, data.center_thickness_blank, data.rx_range_min, data.rx_range_max]);
        this.save();
        const id = this.db.exec('SELECT last_insert_rowid() as id;')[0].values[0][0];
        return this.getCurveById(id);
    }
    getCurveById(id) {
        if (!this.db)
            return undefined;
        const results = this.db.exec(`SELECT * FROM lens_curves WHERE id = ${id};`);
        if (results.length === 0 || results[0].values.length === 0)
            return undefined;
        const r = results[0].values[0];
        return { id: r[0], family_id: r[1], nominal_base_curve: r[2], true_base_curve: r[3], center_thickness_blank: r[4], rx_range_min: r[5], rx_range_max: r[6] };
    }
    deleteCurve(id) {
        if (!this.db)
            return false;
        this.db.run('DELETE FROM lens_curves WHERE id = ?', [id]);
        this.save();
        const check = this.db.exec('SELECT changes() as c;');
        return check.length > 0 && check[0].values[0][0] > 0;
    }
    deleteFamily(id) {
        if (!this.db)
            return false;
        this.db.run('DELETE FROM lens_curves WHERE family_id = ?', [id]);
        this.db.run('DELETE FROM lens_families WHERE id = ?', [id]);
        this.save();
        return true;
    }
    /** Auto-select base curve based on spherical equivalent */
    autoSelectCurve(familyId, sphere, cylinder) {
        const family = this.getFamilyById(familyId);
        if (!family)
            return null;
        const se = sphere + cylinder / 2;
        const results = this.db.exec(`
      SELECT c.*, f.brand_name, f.material_type, f.refractive_index
      FROM lens_curves c
      JOIN lens_families f ON c.family_id = f.id
      WHERE c.family_id = ${familyId}
        AND ${se} >= c.rx_range_min AND ${se} <= c.rx_range_max
      ORDER BY c.id LIMIT 1;
    `);
        if (results.length === 0 || results[0].values.length === 0)
            return null;
        const r = results[0].values[0];
        return {
            id: r[0], family_id: r[1], nominal_base_curve: r[2],
            true_base_curve: r[3], center_thickness_blank: r[4],
            rx_range_min: r[5], rx_range_max: r[6],
            brand_name: r[7], material_type: r[8], refractive_index: r[9],
        };
    }
    /** Get all families with their curves */
    getFamiliesWithCurves() {
        const families = this.getAllFamilies();
        return families.map(f => ({ ...f, curves: this.getCurvesByFamily(f.id) }));
    }
    count() { if (!this.db)
        return 0; const r = this.db.exec('SELECT COUNT(*) as cnt FROM lens_families;'); return r.length ? r[0].values[0][0] : 0; }
    // ---- Legacy flat lens support (back-compat) ----
    // These methods work with the old flat table if it exists, but primarily we use families now
    getLegacyLenses() { return []; }
}
exports.LensStore = LensStore;
//# sourceMappingURL=lensStore.js.map