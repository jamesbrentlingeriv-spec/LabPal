/**
 * Lens Store - Persistent Lens Catalog using SQLite (sql.js)
 *
 * Manages lens families and their base curve variants with RX range mapping.
 * Two tables:
 *   - lens_families: groups related curve options under one product
 *   - lens_curves: individual base curve options with RX range constraints
 */
export interface LensFamily {
    id?: number;
    brand_name: string;
    material_type: string;
    refractive_index: number;
}
export interface LensCurve {
    id?: number;
    family_id: number;
    nominal_base_curve: number;
    true_base_curve: number;
    center_thickness_blank: number;
    rx_range_min: number;
    rx_range_max: number;
}
export interface LensCurveWithBrand extends LensCurve {
    brand_name: string;
    material_type: string;
    refractive_index: number;
}
export interface LensFamilyWithCurves extends LensFamily {
    curves: LensCurve[];
}
export declare class LensStore {
    private db;
    private dbPath;
    private static instance;
    constructor(dbPath?: string);
    static getInstance(): LensStore;
    initialize(): Promise<void>;
    private seedDefaults;
    private save;
    getAllFamilies(): LensFamily[];
    getFamilyById(id: number): LensFamily | undefined;
    createFamily(data: Omit<LensFamily, 'id'>): LensFamily;
    getCurvesByFamily(familyId: number): LensCurve[];
    createCurve(data: Omit<LensCurve, 'id'>): LensCurve;
    getCurveById(id: number): LensCurve | undefined;
    deleteCurve(id: number): boolean;
    deleteFamily(id: number): boolean;
    /** Auto-select base curve based on spherical equivalent */
    autoSelectCurve(familyId: number, sphere: number, cylinder: number): LensCurveWithBrand | null;
    /** Get all families with their curves */
    getFamiliesWithCurves(): LensFamilyWithCurves[];
    count(): number;
    getLegacyLenses(): any[];
}
//# sourceMappingURL=lensStore.d.ts.map