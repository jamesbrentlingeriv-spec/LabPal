"use strict";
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generatePdf = generatePdf;
const puppeteer_1 = __importDefault(require("puppeteer"));
// ---------- SVG Barcode Generator (Code 128) ----------
function generateCode128Barcode(data) {
    const code128B = {
        ' ': [0, [2, 1, 2, 2, 2, 2]], '!': [1, [2, 2, 2, 1, 2, 2]], '"': [2, [2, 2, 2, 2, 2, 1]],
        '#': [3, [1, 2, 1, 2, 2, 3]], '$': [4, [1, 2, 1, 3, 2, 2]], '%': [5, [1, 3, 1, 2, 2, 2]],
        '&': [6, [1, 2, 2, 2, 1, 3]], "'": [7, [1, 2, 2, 3, 1, 2]], '(': [8, [1, 3, 2, 2, 1, 2]],
        ')': [9, [2, 2, 1, 2, 1, 3]], '*': [10, [2, 2, 1, 3, 1, 2]], '+': [11, [2, 3, 1, 2, 1, 2]],
        ',': [12, [1, 1, 2, 2, 3, 2]], '-': [13, [1, 2, 2, 1, 3, 2]], '.': [14, [1, 2, 2, 2, 3, 1]],
        '/': [15, [1, 1, 3, 2, 2, 2]], '0': [16, [1, 3, 3, 1, 2, 1]], '1': [17, [2, 2, 1, 3, 2, 1]],
        '2': [18, [2, 2, 1, 2, 3, 1]], '3': [19, [2, 2, 2, 1, 3, 1]], '4': [20, [1, 3, 2, 1, 3, 1]],
        '5': [21, [2, 1, 3, 1, 3, 1]], '6': [22, [2, 1, 2, 3, 2, 1]], '7': [23, [2, 1, 2, 2, 3, 1]],
        '8': [24, [2, 2, 3, 1, 2, 1]], '9': [25, [2, 2, 1, 1, 3, 2]], ':': [26, [2, 2, 1, 1, 2, 3]],
        ';': [27, [1, 3, 1, 1, 2, 3]], '<': [28, [1, 3, 1, 1, 3, 2]], '=': [29, [1, 1, 2, 1, 3, 3]],
        '>': [30, [1, 1, 2, 3, 3, 1]], '?': [31, [1, 3, 2, 1, 1, 3]], '@': [32, [1, 1, 3, 1, 1, 3]],
        'A': [33, [1, 1, 3, 3, 1, 1]], 'B': [34, [3, 1, 1, 1, 2, 2]], 'C': [35, [3, 1, 1, 2, 2, 1]],
        'D': [36, [3, 2, 1, 1, 2, 1]], 'E': [37, [3, 1, 2, 1, 1, 2]], 'F': [38, [3, 1, 2, 2, 1, 1]],
        'G': [39, [2, 1, 2, 1, 1, 3]], 'H': [40, [2, 1, 2, 1, 3, 1]], 'I': [41, [2, 1, 3, 1, 1, 2]],
        'J': [42, [1, 1, 2, 2, 1, 3]], 'K': [43, [1, 1, 2, 3, 1, 2]], 'L': [44, [1, 1, 3, 2, 1, 2]],
        'M': [45, [1, 3, 1, 2, 1, 2]], 'N': [46, [1, 1, 2, 2, 3, 1]], 'O': [47, [1, 3, 2, 2, 1, 1]],
        'P': [48, [2, 1, 3, 2, 1, 1]], 'Q': [49, [1, 1, 3, 1, 2, 2]], 'R': [50, [1, 1, 3, 2, 2, 1]],
        'S': [51, [3, 1, 3, 1, 1, 1]], 'T': [52, [2, 1, 1, 3, 1, 2]], 'U': [53, [2, 1, 1, 2, 3, 1]],
        'V': [54, [2, 1, 1, 3, 3, 1]], 'W': [55, [3, 1, 1, 1, 3, 1]], 'X': [56, [1, 2, 1, 1, 3, 2]],
        'Y': [57, [1, 2, 1, 3, 1, 2]], 'Z': [58, [1, 3, 1, 2, 1, 2]], '[': [59, [1, 2, 1, 2, 3, 1]],
        '\\': [60, [1, 2, 1, 3, 3, 1]], ']': [61, [1, 3, 1, 2, 3, 1]], '^': [62, [1, 3, 1, 3, 2, 1]],
        '_': [63, [1, 1, 2, 1, 1, 3]], '`': [64, [1, 1, 2, 1, 3, 1]], 'a': [65, [1, 1, 3, 1, 2, 1]],
        'b': [66, [1, 1, 3, 3, 1, 1]], 'c': [67, [2, 1, 1, 1, 2, 3]], 'd': [68, [2, 1, 1, 3, 1, 2]],
        'e': [69, [2, 1, 1, 2, 3, 1]], 'f': [70, [2, 1, 3, 1, 2, 1]], 'g': [71, [2, 2, 1, 1, 1, 3]],
        'h': [72, [2, 2, 1, 1, 3, 1]], 'i': [73, [2, 2, 3, 1, 1, 1]], 'j': [74, [1, 3, 1, 1, 2, 2]],
        'k': [75, [1, 3, 1, 2, 2, 1]], 'l': [76, [1, 3, 3, 1, 1, 1]], 'm': [77, [1, 1, 3, 2, 1, 3]],
        'n': [78, [1, 2, 3, 1, 1, 3]], 'o': [79, [1, 2, 3, 2, 1, 1]], 'p': [80, [2, 2, 3, 2, 1, 1]],
        'q': [81, [2, 2, 1, 1, 3, 2]], 'r': [82, [2, 2, 1, 3, 1, 1]], 's': [83, [2, 1, 2, 2, 1, 3]],
        't': [84, [2, 1, 2, 1, 3, 2]], 'u': [85, [1, 1, 2, 2, 3, 2]], 'v': [86, [1, 2, 2, 1, 3, 2]],
        'w': [87, [1, 2, 2, 2, 3, 1]], 'x': [88, [1, 1, 3, 2, 3, 1]], 'y': [89, [1, 3, 2, 2, 3, 1]],
        'z': [90, [2, 1, 1, 2, 2, 3]], '{': [91, [2, 1, 1, 3, 2, 2]], '|': [92, [2, 3, 1, 1, 2, 2]],
        '}': [93, [2, 2, 1, 1, 2, 3]], '~': [94, [2, 2, 1, 3, 2, 1]],
    };
    const startPattern = [2, 1, 1, 2, 3, 2];
    const stopPattern = [2, 3, 3, 1, 1, 1, 2];
    let checksum = 104;
    for (let i = 0; i < data.length; i++) {
        const entry = code128B[data[i]];
        if (entry)
            checksum += entry[0] * (i + 1);
    }
    checksum = checksum % 103;
    let checksumChar = '';
    for (const [char, entry] of Object.entries(code128B)) {
        if (entry[0] === checksum) {
            checksumChar = char;
            break;
        }
    }
    const patterns = [...startPattern];
    for (const char of data) {
        const entry = code128B[char];
        if (entry)
            patterns.push(...entry[1]);
    }
    const csEntry = code128B[checksumChar];
    if (csEntry)
        patterns.push(...csEntry[1]);
    patterns.push(...stopPattern);
    const barWidth = 1.2;
    const height = 40;
    const totalWidth = patterns.reduce((a, b) => a + b, 0) * barWidth;
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + totalWidth + '" height="' + height + '" viewBox="0 0 ' + totalWidth + ' ' + height + '">';
    svg += '<rect width="' + totalWidth + '" height="' + height + '" fill="white"/>';
    let x = 0;
    for (let i = 0; i < patterns.length; i++) {
        const w = patterns[i] * barWidth;
        if (i % 2 === 0)
            svg += '<rect x="' + x + '" y="0" width="' + w + '" height="' + height + '" fill="black"/>';
        x += w;
    }
    svg += '</svg>';
    return svg;
}
// ---------- 2D Lens Shape SVG Renderer ----------
function renderLensDiagram(traceData, options) {
    const width = 220;
    const height = 220;
    const padding = 15;
    if (!traceData || traceData.length < 3) {
        return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">' +
            '<rect width="' + width + '" height="' + height + '" fill="#f8f9fa" rx="4"/>' +
            '<text x="' + (width / 2) + '" y="' + (height / 2) + '" text-anchor="middle" fill="#9aa0a6" font-size="11" font-family="Arial">No trace data</text></svg>';
    }
    const points = traceData.length;
    const coords = traceData.map((r, i) => {
        const angle = (i / points) * 2 * Math.PI;
        return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
    });
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of coords) {
        if (p.x < minX)
            minX = p.x;
        if (p.x > maxX)
            maxX = p.x;
        if (p.y < minY)
            minY = p.y;
        if (p.y > maxY)
            maxY = p.y;
    }
    const rangeX = maxX - minX;
    const rangeY = maxY - minY;
    const maxRange = Math.max(rangeX, rangeY);
    const scale = (width - padding * 2) / maxRange;
    const cx = width / 2;
    const cy = height / 2;
    let pathD = '';
    for (let i = 0; i < coords.length; i++) {
        const px = cx + coords[i].x * scale;
        const py = cy - coords[i].y * scale;
        if (i === 0)
            pathD += 'M ' + px + ' ' + py;
        else
            pathD += ' L ' + px + ' ' + py;
    }
    pathD += ' Z';
    const geoCenterX = cx;
    const geoCenterY = cy;
    const decX = options.horzDecentration || 0;
    const decY = options.vertDecentration || 0;
    const ocX = geoCenterX + decX * scale;
    const ocY = geoCenterY - decY * scale;
    const segY = geoCenterY + (options.segHeight || 0) * scale - (options.bDimension || 0) / 2 * scale;
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">';
    svg += '<defs><style>' +
        '.ff{fill:rgba(26,115,232,0.04);stroke:#1a73e8;stroke-width:1.5;}' +
        '.ch{stroke:#5f6368;stroke-width:0.5;}' +
        '.gc{stroke:#ea8600;stroke-width:1.5;}' +
        '.oc{fill:#d93025;}' +
        '.sg{stroke:#0f9d58;stroke-width:1.5;stroke-dasharray:4,3;}' +
        '.sl{fill:#0f9d58;font-size:8px;font-family:Arial;}' +
        '.dl{fill:#5f6368;font-size:7px;font-family:Arial;}' +
        '</style></defs>';
    svg += '<rect width="' + width + '" height="' + height + '" fill="#fafafa" rx="4"/>';
    svg += '<line x1="' + padding + '" y1="' + cy + '" x2="' + (width - padding) + '" y2="' + cy + '" class="ch"/>';
    svg += '<line x1="' + cx + '" y1="' + padding + '" x2="' + cx + '" y2="' + (height - padding) + '" class="ch"/>';
    svg += '<path d="' + pathD + '" class="ff"/>';
    const gcSize = 5;
    svg += '<line x1="' + (geoCenterX - gcSize) + '" y1="' + geoCenterY + '" x2="' + (geoCenterX + gcSize) + '" y2="' + geoCenterY + '" class="gc"/>';
    svg += '<line x1="' + geoCenterX + '" y1="' + (geoCenterY - gcSize) + '" x2="' + geoCenterX + '" y2="' + (geoCenterY + gcSize) + '" class="gc"/>';
    svg += '<text x="' + (geoCenterX + gcSize + 2) + '" y="' + (geoCenterY - 2) + '" class="dl">GC</text>';
    svg += '<circle cx="' + ocX + '" cy="' + ocY + '" r="3" class="oc"/>';
    svg += '<circle cx="' + ocX + '" cy="' + ocY + '" r="5" fill="none" stroke="#d93025" stroke-width="0.8"/>';
    svg += '<text x="' + (ocX + 6) + '" y="' + (ocY + 3) + '" class="dl">OC</text>';
    if ((options.isBifocal || options.isTrifocal) && options.segHeight) {
        const segLineX1 = cx - rangeX * scale * 0.35;
        const segLineX2 = cx + rangeX * scale * 0.35;
        svg += '<line x1="' + segLineX1 + '" y1="' + segY + '" x2="' + segLineX2 + '" y2="' + segY + '" class="sg"/>';
        svg += '<text x="' + (segLineX2 + 3) + '" y="' + (segY + 3) + '" class="sl">SEG ' + (options.segHeight || 0).toFixed(1) + '</text>';
    }
    svg += '<text x="' + cx + '" y="' + (height - 3) + '" text-anchor="middle" class="dl">A=' + (options.aDimension || 0).toFixed(1) + '</text>';
    svg += '<text x="' + (width - 3) + '" y="' + (cy + 3) + '" text-anchor="end" class="dl">B=' + (options.bDimension || 0).toFixed(1) + '</text>';
    svg += '</svg>';
    return svg;
}
// ---------- HTML Template Builder ----------
function buildTicketHtml(data) {
    const j = data.job;
    const rEye = data.rightEye || {};
    const lEye = data.leftEye || {};
    const blank = data.blankSpecs || {
        markedBase: 0, trueCurve: 0, sag: 0, centerThickness: 0, edgeThickness: 0,
        toolIndex: 1.530, segInset: 0, padThickness: 0, thinEdge: 0, thickEdge: 0,
    };
    const isMultifocal = j.add !== undefined && j.add > 0;
    const isBifocal = isMultifocal;
    const lensTypeDesc = data.lensTypeDescription ||
        (j.lensMaterial ? j.lensMaterial + (j.add ? ' FT ' + j.add.toFixed(2) + ' BIFOCAL' : '') : 'Unknown');
    const jobBarcodeSvg = generateCode128Barcode(j.id);
    const invBarcodeSvg = generateCode128Barcode(data.invoiceNumber || j.id);
    const diagramSvg = renderLensDiagram(j.traceData || [], {
        segHeight: j.segHeight,
        horzDecentration: rEye.horzDecentration,
        vertDecentration: rEye.vertDecentration,
        isBifocal,
        isTrifocal: false,
        aDimension: j.frameA,
        bDimension: j.frameB,
    });
    const aBox = j.frameA || 0;
    const bBox = j.frameB || 0;
    const ed = j.ed || 0;
    const dbl = j.dbl || 0;
    const fmt = (v, sign = true) => {
        if (v === undefined)
            return '&mdash;';
        return (sign && v >= 0 ? '+' : '') + v.toFixed(2);
    };
    const fmtVal = (v, fallback = '&mdash;') => {
        if (v === undefined || v === null)
            return fallback;
        return String(v);
    };
    // Build HTML using string concatenation to avoid template literal issues
    let html = '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">';
    html += '<style>';
    html += '@page{size:letter portrait;margin:6mm 5mm;}';
    html += '*{margin:0;padding:0;box-sizing:border-box;}';
    html += 'body{font-family:\'Courier New\',\'Lucida Console\',monospace;font-size:7.5pt;color:#000;line-height:1.15;width:100%;}';
    html += '.ticket{width:100%;max-width:8.5in;margin:0 auto;}';
    html += '.sd{border:none;border-top:3px double #000;margin:3px 0;}';
    html += '.top-card{border:1.5px solid #000;padding:3px 4px;margin-bottom:3px;}';
    html += '.hdr{display:flex;justify-content:space-between;border-bottom:1.5px solid #000;padding-bottom:2px;margin-bottom:2px;}';
    html += '.hl{flex:1;font-size:7pt;line-height:1.3;}';
    html += '.hl .cn{font-size:10pt;font-weight:bold;}';
    html += '.hm{flex:0 0 auto;text-align:center;border-left:1px solid #000;border-right:1px solid #000;padding:0 10px;}';
    html += '.hm .tl{font-size:6pt;font-weight:bold;text-transform:uppercase;}';
    html += '.hm .tn{font-size:13pt;font-weight:bold;letter-spacing:1px;}';
    html += '.hr{flex:1;text-align:right;font-size:7pt;line-height:1.3;}';
    html += '.hr .il{font-size:6pt;font-weight:bold;text-transform:uppercase;}';
    html += '.pl-block{display:flex;border-bottom:1px solid #000;padding-bottom:2px;margin-bottom:2px;}';
    html += '.pl-left{flex:1;}';
    html += '.pl-right{flex:0 0 auto;text-align:right;}';
    html += '.section-label{font-size:6pt;font-weight:bold;text-transform:uppercase;color:#555;letter-spacing:0.3px;}';
    html += '.value-lg{font-size:10pt;font-weight:bold;}';
    html += '.grid-table{width:100%;border-collapse:collapse;font-size:7pt;margin:2px 0;}';
    html += '.grid-table th{border:1px solid #000;padding:2px 3px;text-align:center;font-size:5.5pt;font-weight:bold;background:#f0f0f0;text-transform:uppercase;}';
    html += '.grid-table td{border:1px solid #000;padding:2px 3px;text-align:center;font-size:7pt;}';
    html += '.fe-block{display:flex;gap:4px;border-bottom:1px solid #000;padding-bottom:2px;margin-bottom:2px;}';
    html += '.fe-left{flex:1;}';
    html += '.fe-right{flex:0 0 auto;}';
    html += '.fe-grid{display:grid;grid-template-columns:1fr 1fr;gap:1px 8px;font-size:7pt;}';
    html += '.fe-grid .label{font-size:5.5pt;color:#555;text-transform:uppercase;}';
    html += '.fe-grid .val{font-weight:bold;}';
    html += '.diagram-row{display:flex;gap:4px;border-bottom:1px solid #000;padding-bottom:2px;margin-bottom:2px;}';
    html += '.diagram-cell{flex:0 0 auto;}';
    html += '.instructions-cell{flex:1;border-left:1px solid #000;padding-left:4px;}';
    html += '.instructions-cell .inst-box{border:1px solid #000;padding:3px;min-height:50px;font-size:8pt;font-weight:bold;}';
    html += '.pricing-row{display:flex;justify-content:flex-end;gap:10px;font-size:7pt;padding:2px 0;}';
    html += '.pricing-row .total{font-size:9pt;font-weight:bold;}';
    html += '.bottom-card{border:1.5px solid #000;padding:3px 4px;}';
    html += '.bc-header{display:flex;justify-content:space-between;border-bottom:1.5px solid #000;padding-bottom:2px;margin-bottom:2px;}';
    html += '.bc-header .eye-label{font-size:14pt;font-weight:bold;}';
    html += '.bc-header .blocking-note{font-size:6pt;}';
    html += '.bc-cols{display:flex;gap:4px;}';
    html += '.bc-col{flex:1;border:1px solid #000;padding:2px 3px;}';
    html += '.bc-col-title{font-size:8pt;font-weight:bold;text-align:center;border-bottom:1px solid #000;padding-bottom:2px;margin-bottom:2px;}';
    html += '.data-row{display:flex;justify-content:space-between;font-size:6.5pt;padding:1px 0;border-bottom:1px dotted #ccc;}';
    html += '.data-row .dr-label{color:#555;}';
    html += '.data-row .dr-value{font-weight:bold;}';
    html += '.data-section-title{font-size:5.5pt;font-weight:bold;text-transform:uppercase;background:#e8eaed;padding:1px 3px;margin:2px 0;letter-spacing:0.3px;}';
    html += '.no-break{page-break-inside:avoid;}';
    html += '</style></head><body><div class="ticket">';
    // ====== TOP CARD ======
    html += '<div class="top-card no-break">';
    // Header Row
    html += '<div class="hdr">';
    html += '<div class="hl"><div class="cn">' + (data.companyName || 'Pal Optical') + '</div>';
    html += '<div>' + (data.companyAddress || '123 Vision Way, Optown, ST 12345') + '</div>';
    html += '<div>' + (data.companyPhone || '(555) 123-4567') + '</div>';
    html += '<div>Acc#: ' + (data.accountNumber || 'ACC-001') + '</div></div>';
    html += '<div class="hm"><div class="tl">Tray #</div>';
    html += '<div class="tn">' + j.id + '</div>';
    html += jobBarcodeSvg + '</div>';
    html += '<div class="hr"><div class="il">Invoice #</div>';
    html += '<div style="font-size:10pt;font-weight:bold;">' + (data.invoiceNumber || j.id) + '</div>';
    html += invBarcodeSvg + '</div></div>';
    // Patient & Lens Block
    html += '<div class="pl-block">';
    html += '<div class="pl-left"><div class="section-label">Patient</div><div class="value-lg">' + j.patientName + '</div></div>';
    html += '<div class="pl-right"><div class="section-label">Lens Type</div><div class="value-lg" style="font-size:9pt;">' + lensTypeDesc + '</div></div>';
    html += '</div>';
    // Grid Table: RX
    html += '<table class="grid-table"><thead><tr>';
    html += '<th>Eye</th><th>SPH</th><th>CYL</th><th>AXIS</th><th>ADD</th><th>SEG HT</th><th>FPD</th><th>NPD</th><th>OC POS</th><th>H PRISM</th><th>V PRISM</th>';
    html += '</tr></thead><tbody>';
    html += '<tr><td><strong>OD</strong></td>';
    html += '<td>' + fmt(j.sphere) + '</td><td>' + fmt(j.cylinder) + '</td><td>' + j.axis + '&deg;</td>';
    html += '<td>' + (j.add !== undefined ? fmt(j.add) : '&mdash;') + '</td>';
    html += '<td>' + (j.segHeight !== undefined ? j.segHeight.toFixed(1) : '&mdash;') + '</td>';
    html += '<td>&mdash;</td><td>&mdash;</td><td>&mdash;</td>';
    html += '<td>' + (j.prism !== undefined ? fmt(j.prism) : '&mdash;') + '</td>';
    html += '<td>' + (j.base || '&mdash;') + '</td></tr>';
    html += '<tr><td><strong>OS</strong></td>';
    html += '<td>' + fmt(j.sphere) + '</td><td>' + fmt(j.cylinder) + '</td><td>' + j.axis + '&deg;</td>';
    html += '<td>' + (j.add !== undefined ? fmt(j.add) : '&mdash;') + '</td>';
    html += '<td>' + (j.segHeight !== undefined ? j.segHeight.toFixed(1) : '&mdash;') + '</td>';
    html += '<td>&mdash;</td><td>&mdash;</td><td>&mdash;</td>';
    html += '<td>' + (j.prism !== undefined ? fmt(j.prism) : '&mdash;') + '</td>';
    html += '<td>' + (j.base || '&mdash;') + '</td></tr>';
    html += '</tbody></table>';
    // Frame & Edging Details
    html += '<div class="fe-block">';
    html += '<div class="fe-left"><div class="section-label">Frame Details</div><div class="fe-grid">';
    html += '<div><span class="label">Brand:</span> <span class="val">' + fmtVal(data.frameBrand) + '</span></div>';
    html += '<div><span class="label">Size:</span> <span class="val">' + (data.frameSize || (aBox ? aBox.toFixed(0) + '&#x25A0;' + dbl.toFixed(0) : '&mdash;')) + '</span></div>';
    html += '<div><span class="label">Color:</span> <span class="val">' + fmtVal(data.frameColor) + '</span></div>';
    html += '<div><span class="label">Temple:</span> <span class="val">' + fmtVal(data.frameTemple) + '</span></div>';
    html += '<div><span class="label">Type:</span> <span class="val">' + fmtVal(data.frameType) + '</span></div>';
    html += '</div></div>';
    html += '<div class="fe-right"><div class="section-label">A-Box Measurements</div>';
    html += '<div class="fe-grid" style="grid-template-columns:1fr 1fr;">';
    html += '<div><span class="label">A:</span> <span class="val">' + aBox.toFixed(1) + '</span></div>';
    html += '<div><span class="label">B:</span> <span class="val">' + bBox.toFixed(1) + '</span></div>';
    html += '<div><span class="label">ED:</span> <span class="val">' + ed.toFixed(1) + '</span></div>';
    html += '<div><span class="label">DBL:</span> <span class="val">' + dbl.toFixed(1) + '</span></div>';
    html += '</div>';
    html += '<div style="margin-top:2px;"><div class="section-label">Edging (per eye)</div>';
    html += '<div class="fe-grid" style="grid-template-columns:1fr 1fr;">';
    html += '<div><span class="label">H Dec:</span> <span class="val">' + (rEye.horzDecentration !== undefined ? rEye.horzDecentration.toFixed(1) : '&mdash;') + '</span></div>';
    html += '<div><span class="label">V Dec:</span> <span class="val">' + (rEye.vertDecentration !== undefined ? rEye.vertDecentration.toFixed(1) : '&mdash;') + '</span></div>';
    html += '<div><span class="label">Circ:</span> <span class="val">' + (rEye.circumference !== undefined ? rEye.circumference.toFixed(1) : '&mdash;') + '</span></div>';
    html += '<div></div></div></div></div></div>';
    // Diagram + Instructions Row
    html += '<div class="diagram-row">';
    html += '<div class="diagram-cell"><div class="section-label" style="text-align:center;">Verification Diagram</div>';
    html += diagramSvg + '</div>';
    html += '<div class="instructions-cell"><div class="section-label">Special Instructions</div>';
    html += '<div class="inst-box">' + (data.specialInstructions || 'N/A') + '</div></div></div>';
    // Pricing
    html += '<div class="pricing-row">';
    html += '<span>Base Price: <strong>$' + (data.basePrice || 0).toFixed(2) + '</strong></span>';
    html += '<span>Frame: <strong>$' + (data.framePrice || 0).toFixed(2) + '</strong></span>';
    html += '<span>Edging: <strong>$' + (data.edgingPrice || 0).toFixed(2) + '</strong></span>';
    html += '<span class=\"total\">Total: <strong>$' + (data.invoiceTotal || 0).toFixed(2) + '</strong></span>';
    html += '</div>';
    html += '</div>';
    html += '<hr class=\"sd\">';
    html += '<div class=\"bottom-card no-break\">';
    html += '<div class=\"bc-header\">';
    html += '<div><div class=\"eye-label\">LEFT</div><div class=\"blocking-note\">' + (data.blockingMedia || 'OWC Wax 60mm') + '</div></div>';
    html += '<div style=\"text-align:center;\"><div class=\"section-label\" style=\"font-size:7pt;\">SURFACING & TOOLING CARD</div><div style=\"font-size:6pt;color:#555;\">Generator Setup & Lap Selection</div></div>';
    html += '<div style=\"text-align:right;\"><div class=\"eye-label\">RIGHT</div><div class=\"blocking-note\">' + (data.blockingMedia || 'OWC Wax 60mm') + '</div></div>';
    html += '</div>';
    html += '<div class=\"bc-cols\">';
    html += '<div class=\"bc-col\"><div class=\"bc-col-title\">&#9664; OS (Left Eye)</div>';
    html += '<div class=\"data-section-title\">Surface Layout</div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Horz Dec:</span><span class=\"dr-value\">' + (lEye.horzDecentration !== undefined ? lEye.horzDecentration.toFixed(1) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Vert Dec:</span><span class=\"dr-value\">' + (lEye.vertDecentration !== undefined ? lEye.vertDecentration.toFixed(1) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Layout Axis:</span><span class=\"dr-value\">' + j.axis + '&deg;</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Prism Axis:</span><span class=\"dr-value\">' + (j.base || '&mdash;') + '</span></div>';
    html += '<div class=\"data-section-title\">Generator Math</div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Raw Base:</span><span class=\"dr-value\">' + (j.nominalBaseCurve !== undefined ? fmt(j.nominalBaseCurve) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Raw Cross:</span><span class=\"dr-value\">' + (j.trueBaseCurve !== undefined ? fmt(j.trueBaseCurve) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Calc Base:</span><span class=\"dr-value\">' + (j.lensCurveSpherical !== undefined ? fmt(j.lensCurveSpherical) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Calc Cross:</span><span class=\"dr-value\">' + (j.lensCurveCylinder !== undefined ? fmt(j.lensCurveCylinder) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Gen Front:</span><span class=\"dr-value\">' + (j.nominalBaseCurve !== undefined ? fmt(j.nominalBaseCurve) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Prism:</span><span class=\"dr-value\">' + (j.prism !== undefined ? fmt(j.prism) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Gen Thick:</span><span class=\"dr-value\">' + (j.centerThickness !== undefined ? j.centerThickness.toFixed(2) + 'mm' : '&mdash;') + '</span></div>';
    html += '<div class=\"data-section-title\">Tools / Lap Selection</div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Base Tool:</span><span class=\"dr-value\">' + (j.lensCurveSpherical !== undefined ? fmt(j.lensCurveSpherical) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Cross Tool:</span><span class=\"dr-value\">' + (j.lensCurveCylinder !== undefined ? fmt(j.lensCurveCylinder) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Tool In Stock:</span><span class=\"dr-value\">' + (j.lensCurveSpherical !== undefined && j.lensCurveCylinder !== undefined ? 'YES (' + fmt(j.lensCurveSpherical) + '/' + fmt(j.lensCurveCylinder) + ')' : '&mdash;') + '</span></div>';
    html += '<div class=\"data-section-title\">Physical Blank Specs</div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Marked Base:</span><span class=\"dr-value\">' + fmt(blank.markedBase) + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">True Curve:</span><span class=\"dr-value\">' + fmt(blank.trueCurve) + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Sag:</span><span class=\"dr-value\">' + fmt(blank.sag) + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Blank CT:</span><span class=\"dr-value\">' + blank.centerThickness.toFixed(2) + 'mm</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Blank ET:</span><span class=\"dr-value\">' + blank.edgeThickness.toFixed(2) + 'mm</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Tool Index:</span><span class=\"dr-value\">' + blank.toolIndex.toFixed(3) + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Seg Inset:</span><span class=\"dr-value\">' + blank.segInset.toFixed(2) + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Pad Thick:</span><span class=\"dr-value\">' + blank.padThickness.toFixed(2) + 'mm</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Thin Edge:</span><span class=\"dr-value\">' + blank.thinEdge.toFixed(2) + 'mm</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Thick Edge:</span><span class=\"dr-value\">' + blank.thickEdge.toFixed(2) + 'mm</span></div>';
    html += '</div>';
    html += '<div class=\"bc-col\"><div class=\"bc-col-title\">OD (Right Eye) &#9654;</div>';
    html += '<div class=\"data-section-title\">Surface Layout</div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Horz Dec:</span><span class=\"dr-value\">' + (rEye.horzDecentration !== undefined ? rEye.horzDecentration.toFixed(1) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Vert Dec:</span><span class=\"dr-value\">' + (rEye.vertDecentration !== undefined ? rEye.vertDecentration.toFixed(1) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Layout Axis:</span><span class=\"dr-value\">' + j.axis + '&deg;</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Prism Axis:</span><span class=\"dr-value\">' + (j.base || '&mdash;') + '</span></div>';
    html += '<div class=\"data-section-title\">Generator Math</div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Raw Base:</span><span class=\"dr-value\">' + (j.nominalBaseCurve !== undefined ? fmt(j.nominalBaseCurve) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Raw Cross:</span><span class=\"dr-value\">' + (j.trueBaseCurve !== undefined ? fmt(j.trueBaseCurve) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Calc Base:</span><span class=\"dr-value\">' + (j.lensCurveSpherical !== undefined ? fmt(j.lensCurveSpherical) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Calc Cross:</span><span class=\"dr-value\">' + (j.lensCurveCylinder !== undefined ? fmt(j.lensCurveCylinder) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Gen Front:</span><span class=\"dr-value\">' + (j.nominalBaseCurve !== undefined ? fmt(j.nominalBaseCurve) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Prism:</span><span class=\"dr-value\">' + (j.prism !== undefined ? fmt(j.prism) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Gen Thick:</span><span class=\"dr-value\">' + (j.centerThickness !== undefined ? j.centerThickness.toFixed(2) + 'mm' : '&mdash;') + '</span></div>';
    html += '<div class=\"data-section-title\">Tools / Lap Selection</div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Base Tool:</span><span class=\"dr-value\">' + (j.lensCurveSpherical !== undefined ? fmt(j.lensCurveSpherical) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Cross Tool:</span><span class=\"dr-value\">' + (j.lensCurveCylinder !== undefined ? fmt(j.lensCurveCylinder) : '&mdash;') + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Tool In Stock:</span><span class=\"dr-value\">' + (j.lensCurveSpherical !== undefined && j.lensCurveCylinder !== undefined ? 'YES (' + fmt(j.lensCurveSpherical) + '/' + fmt(j.lensCurveCylinder) + ')' : '&mdash;') + '</span></div>';
    html += '<div class=\"data-section-title\">Physical Blank Specs</div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Marked Base:</span><span class=\"dr-value\">' + fmt(blank.markedBase) + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">True Curve:</span><span class=\"dr-value\">' + fmt(blank.trueCurve) + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Sag:</span><span class=\"dr-value\">' + fmt(blank.sag) + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Blank CT:</span><span class=\"dr-value\">' + blank.centerThickness.toFixed(2) + 'mm</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Blank ET:</span><span class=\"dr-value\">' + blank.edgeThickness.toFixed(2) + 'mm</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Tool Index:</span><span class=\"dr-value\">' + blank.toolIndex.toFixed(3) + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Seg Inset:</span><span class=\"dr-value\">' + blank.segInset.toFixed(2) + '</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Pad Thick:</span><span class=\"dr-value\">' + blank.padThickness.toFixed(2) + 'mm</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Thin Edge:</span><span class=\"dr-value\">' + blank.thinEdge.toFixed(2) + 'mm</span></div>';
    html += '<div class=\"data-row\"><span class=\"dr-label\">Thick Edge:</span><span class=\"dr-value\">' + blank.thickEdge.toFixed(2) + 'mm</span></div>';
    html += '</div>';
    html += '</div>';
    html += '</div>';
    html += '</div>';
    html += '</body></html>';
    return html;
}
// ---------- PDF Generator ----------
/**
 * Generate a PDF buffer from the ticket data using Puppeteer.
 * Launches headless Chrome, renders the HTML, and produces a PDF.
 */
async function generatePdf(data) {
    const html = buildTicketHtml(data);
    const browser = await puppeteer_1.default.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    try {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });
        const pdf = await page.pdf({
            format: 'Letter',
            printBackground: true,
            margin: { top: '6mm', right: '5mm', bottom: '6mm', left: '5mm' },
        });
        return Buffer.from(pdf);
    }
    finally {
        await browser.close();
    }
}
//# sourceMappingURL=printTicket.js.map