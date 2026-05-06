/**
 * LabPal Print Job Ticket Service
 *
 * Generates a professional 2-part optical lab tray ticket PDF using
 * Puppeteer headless HTML-to-PDF rendering.
 *
 * The ticket is split into two main sections on a single printable page:
 *   1. TOP CARD: Invoice / Rx Order Record with 2D verification diagram
 *   2. BOTTOM CARD: Lab Work Ticket (Left/Right processing columns)
 *
 * Layout matches the National Optronics standard LAB TRAY TICKET format.
 */
import { OmaJob } from '../oma/protocol';
export interface PrintTicketData {
    job: OmaJob;
    companyName?: string;
    companyAddress?: string;
    companyPhone?: string;
    accountNumber?: string;
    invoiceNumber?: string;
    specialInstructions?: string;
    basePrice?: number;
    framePrice?: number;
    edgingPrice?: number;
    invoiceTotal?: number;
    frameBrand?: string;
    frameSize?: string;
    frameColor?: string;
    frameTemple?: string;
    frameType?: string;
    rightEye?: {
        horzDecentration?: number;
        vertDecentration?: number;
        circumference?: number;
        segInset?: number;
    };
    leftEye?: {
        horzDecentration?: number;
        vertDecentration?: number;
        circumference?: number;
        segInset?: number;
    };
    lensTypeDescription?: string;
    blockingMedia?: string;
    blankSpecs?: {
        markedBase: number;
        trueCurve: number;
        sag: number;
        centerThickness: number;
        edgeThickness: number;
        toolIndex: number;
        segInset: number;
        padThickness: number;
        thinEdge: number;
        thickEdge: number;
    };
}
/**
 * Generate a PDF buffer from the ticket data using Puppeteer.
 * Launches headless Chrome, renders the HTML, and produces a PDF.
 */
export declare function generatePdf(data: PrintTicketData): Promise<Buffer>;
//# sourceMappingURL=printTicket.d.ts.map