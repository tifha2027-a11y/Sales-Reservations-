import ExcelJS from 'exceljs';
import type {
  AppDatabase,
  CancelledReportData,
  ComprehensiveReportData,
  JournalReportData,
  MatrixDetailRow,
  MatrixReportData,
  Opportunity,
} from '../src/types/system.ts';

function styleHeaderRow(row: ExcelJS.Row, fillHex = 'FF1E293B'): void {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillHex } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
  row.height = 24;
}

export async function exportOpportunitiesExcel(
  opportunities: Opportunity[]
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Opportunities');
  ws.columns = [
    { header: 'ID', key: 'id', width: 12 },
    { header: 'Category', key: 'category', width: 18 },
    { header: 'Status', key: 'status', width: 18 },
    { header: 'Client Name', key: 'clientName', width: 24 },
    { header: 'Company', key: 'companyName', width: 22 },
    { header: 'Phone', key: 'phone', width: 15 },
    { header: 'Agent', key: 'assignedAgent', width: 18 },
    { header: 'Source', key: 'source', width: 18 },
    { header: 'Arrival', key: 'arrivalDate', width: 13 },
    { header: 'Departure', key: 'departureDate', width: 13 },
    { header: 'Nights', key: 'nights', width: 9 },
    { header: 'Room Nights', key: 'roomNights', width: 12 },
    { header: 'Subtotal (SAR)', key: 'subtotalBeforeTax', width: 15 },
    { header: 'Municipality (SAR)', key: 'municipalityAmount', width: 16 },
    { header: 'VAT 15% (SAR)', key: 'vatAmount', width: 14 },
    { header: 'Total (SAR)', key: 'totalAmount', width: 15 },
    { header: 'ADR (SAR)', key: 'adr', width: 12 },
    { header: 'OPERA Conf #', key: 'operaConfirmationNo', width: 15 },
  ];
  styleHeaderRow(ws.getRow(1), 'FF0F172A');

  for (const opp of opportunities) {
    ws.addRow(opp);
  }

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function exportMatrixExcel(
  matrix: MatrixReportData,
  title = 'Matrix Report'
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(title.slice(0, 31));
  ws.columns = [
    { header: 'RATE_CODE', key: 'rateCode', width: 18 },
    { header: 'ARRIVAL', key: 'arrival', width: 14 },
    { header: 'DEPARTURE', key: 'departure', width: 14 },
    { header: 'FULL_NAME', key: 'fullName', width: 26 },
    { header: 'ROOM_CATEGORY_LABEL', key: 'roomCategoryLabel', width: 24 },
    { header: 'NIGHTS', key: 'nights', width: 10 },
    { header: 'REVENUE (SAR)', key: 'revenue', width: 16 },
    { header: 'ADR (SAR)', key: 'adr', width: 14 },
  ];
  styleHeaderRow(ws.getRow(1), 'FF0284C7');

  for (const r of matrix.rows) {
    ws.addRow(r);
  }
  const totalRow = ws.addRow({
    rateCode: 'Grand Total',
    nights: matrix.totalNights,
    revenue: matrix.totalRevenue,
    adr: matrix.adr,
  });
  totalRow.font = { bold: true };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function exportHoneymoonExcel(
  rows: MatrixDetailRow[]
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Honeymoon Matrix');
  ws.columns = [
    { header: 'RATE_CODE', key: 'rateCode', width: 18 },
    { header: 'ARRIVAL', key: 'arrival', width: 14 },
    { header: 'DEPARTURE', key: 'departure', width: 14 },
    { header: 'FULL_NAME', key: 'fullName', width: 26 },
    { header: 'ROOM_CATEGORY_LABEL', key: 'roomCategoryLabel', width: 24 },
    { header: 'NIGHTS', key: 'nights', width: 10 },
    { header: 'REVENUE (SAR)', key: 'revenue', width: 16 },
  ];
  styleHeaderRow(ws.getRow(1), 'FF6D28D9');
  for (const r of rows) ws.addRow(r);
  const nightsTotal = rows.reduce((s, r) => s + r.nights, 0);
  const revTotal = rows.reduce((s, r) => s + r.revenue, 0);
  const sumRow = ws.addRow({
    rateCode: 'Total',
    nights: nightsTotal,
    revenue: revTotal,
  });
  sumRow.font = { bold: true };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function exportJournalExcel(
  journal: JournalReportData
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Journal By Trn Code');
  ws.columns = [
    { header: 'Date', key: 'date', width: 12 },
    { header: 'Time', key: 'time', width: 10 },
    { header: 'Room No.', key: 'roomNo', width: 11 },
    { header: 'Name', key: 'name', width: 22 },
    { header: 'Trn. Code', key: 'trnCode', width: 11 },
    { header: 'Description', key: 'description', width: 28 },
    { header: 'Category', key: 'category', width: 16 },
    { header: 'Curr', key: 'curr', width: 8 },
    { header: 'Debit', key: 'debit', width: 12 },
    { header: 'Credit', key: 'credit', width: 12 },
    { header: 'Net Amount', key: 'netAmount', width: 13 },
    { header: 'Cash ID', key: 'cashId', width: 11 },
    { header: 'User Name', key: 'userName', width: 14 },
    { header: 'Note', key: 'note', width: 28 },
  ];
  styleHeaderRow(ws.getRow(1), 'FF15803D');
  for (const entry of journal.entries) {
    ws.addRow(entry);
  }
  ws.addRow({});
  ws.addRow({ description: 'Room Package Total', netAmount: journal.roomPackageTotal }).font = { bold: true };
  ws.addRow({ description: 'Upselling Total', netAmount: journal.upsellingTotal }).font = { bold: true };
  ws.addRow({ description: 'Grand Net Total', netAmount: journal.grandNetTotal }).font = { bold: true };

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function exportCancelledExcel(
  cancelled: CancelledReportData
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Revenue Loss');
  ws.columns = [
    { header: 'Confirmation No.', key: 'confirmationNo', width: 18 },
    { header: 'Guest Name', key: 'guestName', width: 24 },
    { header: 'Rate Code', key: 'rateCode', width: 16 },
    { header: 'Arrival', key: 'arrival', width: 13 },
    { header: 'Departure', key: 'departure', width: 13 },
    { header: 'Total Nights', key: 'nights', width: 13 },
    { header: 'Cancellation Reason', key: 'cancellationReason', width: 28 },
    { header: 'Revenue Loss (SAR)', key: 'revenueLoss', width: 18 },
  ];
  styleHeaderRow(ws.getRow(1), 'FFB91C1C');
  for (const r of cancelled.rows) ws.addRow(r);
  const totalRow = ws.addRow({
    confirmationNo: 'Grand Total',
    nights: cancelled.grandTotalNights,
    revenueLoss: cancelled.grandTotalLoss,
  });
  totalRow.font = { bold: true };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const TEAL_HEADER = 'FF116085';
const ZEBRA_LIGHT = 'FFD9EEF7';
const BORDER_BLUE = 'FF6BB6D6';
const BORDER_DARK = 'FF0F172A';
const FORMAL_FONT_NAME = 'Calibri';
const SAR_ACCOUNTING_FMT = '"SAR"* #,##0.00';

function formatDisplayDate(raw: string): string {
  if (!raw || raw === '-') return '-';
  const s = raw.trim();
  const iso = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (iso) {
    return `${iso[3].padStart(2, '0')}/${iso[2].padStart(2, '0')}/${iso[1]}`;
  }
  const dmy2 = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})$/);
  if (dmy2) {
    return `${dmy2[1].padStart(2, '0')}/${dmy2[2].padStart(2, '0')}/20${dmy2[3]}`;
  }
  const dmy4 = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy4) {
    return `${dmy4[1].padStart(2, '0')}/${dmy4[2].padStart(2, '0')}/${dmy4[3]}`;
  }
  return s;
}

function applyCellBorder(
  cell: ExcelJS.Cell,
  color = BORDER_BLUE,
  topStyle: ExcelJS.BorderStyle = 'thin',
  bottomStyle: ExcelJS.BorderStyle = 'thin'
): void {
  cell.border = {
    top: { style: topStyle, color: { argb: color } },
    bottom: { style: bottomStyle, color: { argb: color } },
    left: { style: 'thin', color: { argb: color } },
    right: { style: 'thin', color: { argb: color } },
  };
}

function styleTealHeaderRange(
  ws: ExcelJS.Worksheet,
  rowNum: number,
  headers: string[]
): void {
  const row = ws.getRow(rowNum);
  row.height = 19;
  headers.forEach((h, idx) => {
    const cell = row.getCell(idx + 1);
    cell.value = h;
    cell.font = {
      name: FORMAL_FONT_NAME,
      bold: true,
      size: 10,
      color: { argb: 'FFFFFFFF' },
    };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TEAL_HEADER } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    applyCellBorder(cell, BORDER_BLUE, 'thin', 'thin');
  });
}

function styleZebraRowCells(
  ws: ExcelJS.Worksheet,
  rowNum: number,
  startCol: number,
  endCol: number,
  zebraIndex: number
): void {
  const isEven = zebraIndex % 2 === 1;
  const fillColor = isEven ? ZEBRA_LIGHT : 'FFFFFFFF';
  const row = ws.getRow(rowNum);
  row.height = 16.5;
  for (let c = startCol; c <= endCol; c++) {
    const cell = row.getCell(c);
    cell.font = {
      name: FORMAL_FONT_NAME,
      size: 9.5,
      color: { argb: 'FF0F172A' },
    };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillColor } };
    applyCellBorder(cell, BORDER_BLUE, 'thin', 'thin');
  }
}

function applyRotatedSectionLabel(
  ws: ExcelJS.Worksheet,
  startRow: number,
  endRow: number,
  label: string
): void {
  if (endRow < startRow) return;
  if (endRow > startRow) {
    ws.mergeCells(startRow, 1, endRow, 1);
  }
  const cell = ws.getCell(startRow, 1);
  cell.value = label;
  cell.font = {
    name: FORMAL_FONT_NAME,
    bold: true,
    size: 10,
    color: { argb: 'FF0F172A' },
  };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
  cell.alignment = {
    vertical: 'middle',
    horizontal: 'center',
    textRotation: 90,
    wrapText: true,
  };
  for (let r = startRow; r <= endRow; r++) {
    const rowCell = ws.getCell(r, 1);
    rowCell.border = {
      top: r === startRow ? { style: 'thin', color: { argb: BORDER_BLUE } } : undefined,
      bottom: r === endRow ? { style: 'thin', color: { argb: BORDER_BLUE } } : undefined,
      left: { style: 'thin', color: { argb: BORDER_BLUE } },
      right: { style: 'thin', color: { argb: BORDER_BLUE } },
    };
  }
}

/**
 * Exact 5-Section Comprehensive Report ("Upselling" Sheet) matching reference screenshot
 * with formal Calibri typography and single-page landscape print fit.
 */
export async function exportComprehensiveExcel(
  comp: ComprehensiveReportData
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Upselling', {
    views: [{ showGridLines: true }],
  });

  ws.columns = [
    { width: 17 }, // Col A: Section Label / PRODUCT_DESC / RATE_CODE
    { width: 34 }, // Col B: ADULTS (Guest Name) / ARRIVAL
    { width: 24 }, // Col C: ARRIVAL / DEPARTURE
    { width: 28 }, // Col D: Nights (Amount) / Quantity / FULL_NAME
    { width: 24 }, // Col E: Column1 (Tag) / Amount / ROOM_CATEGORY_LABEL
  ];

  // Configure crisp 1-page formal print output
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 1,
    horizontalCentered: true,
    verticalCentered: false,
    margins: {
      left: 0.25,
      right: 0.25,
      top: 0.25,
      bottom: 0.25,
      header: 0.1,
      footer: 0.1,
    },
  };

  // Row 1: Top Title "Upselling"
  ws.mergeCells('D1:E1');
  const titleCell = ws.getCell('D1');
  titleCell.value = 'Upselling';
  titleCell.font = {
    name: FORMAL_FONT_NAME,
    bold: true,
    size: 12,
    color: { argb: 'FF0F172A' },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(1).height = 20;

  let curRow = 2;

  // =========================================================================
  // SECTION 1: Upselling Packages
  // Columns: PRODUCT_DESC | ADULTS | ARRIVAL | Nights | Column1
  // =========================================================================
  styleTealHeaderRange(ws, curRow, [
    'PRODUCT_DESC',
    'ADULTS',
    'ARRIVAL',
    'Nights',
    'Column1',
  ]);
  curRow++;

  const s1Start = curRow;
  const s1Rows = comp.upsellingPackages.length > 0 ? comp.upsellingPackages : [];
  if (s1Rows.length === 0) {
    const r = ws.getRow(curRow);
    r.getCell(2).value = '-';
    r.getCell(3).value = '-';
    r.getCell(4).value = 0;
    r.getCell(5).value = '-';
    styleZebraRowCells(ws, curRow, 2, 5, 0);
    curRow++;
  } else {
    s1Rows.forEach((item, idx) => {
      const r = ws.getRow(curRow);
      r.getCell(2).value = item.guestName || item.productDesc || '-';
      r.getCell(3).value = formatDisplayDate(item.arrival);
      r.getCell(4).value = Number(item.amount) || 0;
      r.getCell(5).value = item.packageTag || item.productDesc || '-';
      styleZebraRowCells(ws, curRow, 2, 5, idx);
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'left' };
      r.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(4).numFmt = '#,##0.##';
      r.getCell(5).alignment = { vertical: 'middle', horizontal: 'left' };
      curRow++;
    });
  }
  applyRotatedSectionLabel(ws, s1Start, curRow - 1, 'Upselling Packages');

  // Section 1 Footer: Total amount = | SAR X,XXX.XX
  const s1Total = comp.upsellingPackages.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const s1Foot = ws.getRow(curRow);
  s1Foot.height = 18;
  s1Foot.getCell(3).value = 'Total amount =';
  s1Foot.getCell(3).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s1Foot.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
  s1Foot.getCell(3).border = {
    top: { style: 'thin', color: { argb: BORDER_DARK } },
    bottom: { style: 'medium', color: { argb: BORDER_DARK } },
  };
  s1Foot.getCell(4).value = Number(s1Total.toFixed(2));
  s1Foot.getCell(4).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s1Foot.getCell(4).numFmt = SAR_ACCOUNTING_FMT;
  s1Foot.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' };
  s1Foot.getCell(4).border = {
    top: { style: 'thin', color: { argb: BORDER_DARK } },
    bottom: { style: 'medium', color: { argb: BORDER_DARK } },
  };
  curRow += 2; // blank row

  // =========================================================================
  // SECTION 2: Upsell Executive Suite
  // Columns: PRODUCT_DESC | ARRIVAL | DEPARTURE | Quantity | Amount
  // =========================================================================
  styleTealHeaderRange(ws, curRow, [
    'PRODUCT_DESC',
    'ARRIVAL',
    'DEPARTURE',
    'Quantity',
    'Amount',
  ]);
  curRow++;

  const s2Start = curRow;
  if (comp.upsellExecutiveSuite.length === 0) {
    const r = ws.getRow(curRow);
    r.getCell(2).value = '-';
    r.getCell(3).value = 'Upsell Executive Suite';
    r.getCell(4).value = 0;
    r.getCell(5).value = 0;
    styleZebraRowCells(ws, curRow, 2, 5, 0);
    r.getCell(5).numFmt = '#,##0.00';
    curRow++;
  } else {
    comp.upsellExecutiveSuite.forEach((item, idx) => {
      const r = ws.getRow(curRow);
      r.getCell(2).value = formatDisplayDate(item.arrival);
      r.getCell(3).value =
        item.departure && item.departure !== item.arrival
          ? formatDisplayDate(item.departure)
          : item.productDesc || 'Upsell Executive Suite';
      r.getCell(4).value = Number(item.quantity) || 1;
      r.getCell(5).value = Number(item.amount) || 0;
      styleZebraRowCells(ws, curRow, 2, 5, idx);
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };
      r.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
      r.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
      r.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(5).numFmt = '#,##0.00';
      curRow++;
    });
  }
  applyRotatedSectionLabel(ws, s2Start, curRow - 1, 'Upsell\nExecutive\nSuite');

  // Section 2 Footer: {n} nights | Total amount = | SAR X,XXX.XX
  const s2Nights = comp.upsellExecutiveSuite.reduce(
    (s, r) => s + (Number(r.quantity) || 0),
    0
  );
  const s2Total = comp.upsellExecutiveSuite.reduce(
    (s, r) => s + (Number(r.amount) || 0),
    0
  );
  const s2Foot = ws.getRow(curRow);
  s2Foot.height = 18;
  s2Foot.getCell(3).value = `${s2Nights} nights`;
  s2Foot.getCell(3).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s2Foot.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
  s2Foot.getCell(3).border = {
    top: { style: 'thin', color: { argb: BORDER_DARK } },
    bottom: { style: 'medium', color: { argb: BORDER_DARK } },
  };
  s2Foot.getCell(4).value = 'Total amount =';
  s2Foot.getCell(4).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s2Foot.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
  s2Foot.getCell(4).border = {
    top: { style: 'thin', color: { argb: BORDER_DARK } },
    bottom: { style: 'medium', color: { argb: BORDER_DARK } },
  };
  s2Foot.getCell(5).value = Number(s2Total.toFixed(2));
  s2Foot.getCell(5).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s2Foot.getCell(5).numFmt = SAR_ACCOUNTING_FMT;
  s2Foot.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };
  s2Foot.getCell(5).border = {
    top: { style: 'thin', color: { argb: BORDER_DARK } },
    bottom: { style: 'medium', color: { argb: BORDER_DARK } },
  };
  curRow += 2;

  // =========================================================================
  // SECTION 3: Stay and Dine
  // Columns: RATE_CODE | ARRIVAL | DEPARTURE | FULL_NAME | ROOM_CATEGORY_LABEL
  // =========================================================================
  styleTealHeaderRange(ws, curRow, [
    'RATE_CODE',
    'ARRIVAL',
    'DEPARTURE',
    'FULL_NAME',
    'ROOM_CATEGORY_LABEL',
  ]);
  curRow++;

  const s3Start = curRow;
  if (comp.stayAndDine.length === 0) {
    const r = ws.getRow(curRow);
    r.getCell(2).value = '-';
    r.getCell(3).value = '-';
    r.getCell(4).value = '-';
    r.getCell(5).value = '-';
    styleZebraRowCells(ws, curRow, 2, 5, 0);
    curRow++;
  } else {
    comp.stayAndDine.forEach((item, idx) => {
      const r = ws.getRow(curRow);
      r.getCell(2).value = formatDisplayDate(item.arrival);
      r.getCell(3).value = formatDisplayDate(item.departure);
      r.getCell(4).value = item.fullName;
      r.getCell(5).value = item.roomCategoryLabel;
      styleZebraRowCells(ws, curRow, 2, 5, idx);
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };
      r.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
      r.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
      r.getCell(5).alignment = { vertical: 'middle', horizontal: 'center' };
      curRow++;
    });
  }
  applyRotatedSectionLabel(ws, s3Start, curRow - 1, 'Stay\nand\nDine');

  // Section 3 Footer: {n} nights | Total = | SAR X,XXX.XX
  const s3Nights = comp.stayAndDine.reduce((s, r) => s + (Number(r.nights) || 0), 0);
  const s3Total = comp.stayAndDine.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const s3Foot = ws.getRow(curRow);
  s3Foot.height = 18;
  s3Foot.getCell(3).value = `${s3Nights} nights`;
  s3Foot.getCell(3).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s3Foot.getCell(3).alignment = { vertical: 'middle', horizontal: 'left' };
  s3Foot.getCell(3).border = {
    top: { style: 'thin', color: { argb: BORDER_DARK } },
    bottom: { style: 'medium', color: { argb: BORDER_DARK } },
  };
  s3Foot.getCell(4).value = 'Total =';
  s3Foot.getCell(4).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s3Foot.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
  s3Foot.getCell(4).border = {
    top: { style: 'thin', color: { argb: BORDER_DARK } },
    bottom: { style: 'medium', color: { argb: BORDER_DARK } },
  };
  s3Foot.getCell(5).value = Number(s3Total.toFixed(2));
  s3Foot.getCell(5).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s3Foot.getCell(5).numFmt = SAR_ACCOUNTING_FMT;
  s3Foot.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };
  s3Foot.getCell(5).border = {
    top: { style: 'thin', color: { argb: BORDER_DARK } },
    bottom: { style: 'medium', color: { argb: BORDER_DARK } },
  };
  curRow += 2;

  // =========================================================================
  // SECTION 4: Honeymooners Offer
  // Sub-Title row: Honeymooners Offer
  // Columns: RATE_CODE | ARRIVAL | DEPARTURE | FULL_NAME
  // =========================================================================
  ws.mergeCells(curRow, 2, curRow, 4);
  const hmTitle = ws.getCell(curRow, 2);
  hmTitle.value = 'Honeymooners Offer';
  hmTitle.font = {
    name: FORMAL_FONT_NAME,
    bold: true,
    size: 11,
    color: { argb: 'FF0F172A' },
  };
  hmTitle.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(curRow).height = 19;
  curRow++;

  styleTealHeaderRange(ws, curRow, [
    'RATE_CODE',
    'ARRIVAL',
    'DEPARTURE',
    'FULL_NAME',
  ]);
  curRow++;

  const s4Start = curRow;
  const hmVerticalLabel =
    comp.honeymoonersOffer.length > 0 && comp.honeymoonersOffer[0].rateCode
      ? comp.honeymoonersOffer[0].rateCode
      : 'Tow nights';

  if (comp.honeymoonersOffer.length === 0) {
    const r = ws.getRow(curRow);
    r.getCell(2).value = '-';
    r.getCell(3).value = '-';
    r.getCell(4).value = '-';
    styleZebraRowCells(ws, curRow, 2, 4, 0);
    curRow++;
  } else {
    comp.honeymoonersOffer.forEach((item, idx) => {
      const r = ws.getRow(curRow);
      r.getCell(2).value = formatDisplayDate(item.arrival);
      r.getCell(3).value = formatDisplayDate(item.departure);
      r.getCell(4).value = item.fullName;
      styleZebraRowCells(ws, curRow, 2, 4, idx);
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };
      r.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
      r.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
      curRow++;
    });
  }
  applyRotatedSectionLabel(ws, s4Start, curRow - 1, hmVerticalLabel);

  // Section 4 Footer: {n} nights | Total = | SAR X,XXX.XX
  const s4Nights = comp.honeymoonersOffer.reduce(
    (s, r) => s + (Number(r.nights) || 0),
    0
  );
  const s4Total = comp.honeymoonersOffer.reduce(
    (s, r) => s + (Number(r.amount) || 0),
    0
  );
  const s4Foot = ws.getRow(curRow);
  s4Foot.height = 18;
  s4Foot.getCell(2).value = `${s4Nights} nights`;
  s4Foot.getCell(2).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s4Foot.getCell(2).alignment = { vertical: 'middle', horizontal: 'left' };
  s4Foot.getCell(2).border = {
    top: { style: 'thin', color: { argb: BORDER_DARK } },
    bottom: { style: 'medium', color: { argb: BORDER_DARK } },
  };
  s4Foot.getCell(3).value = 'Total =';
  s4Foot.getCell(3).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s4Foot.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
  s4Foot.getCell(3).border = {
    top: { style: 'thin', color: { argb: BORDER_DARK } },
    bottom: { style: 'medium', color: { argb: BORDER_DARK } },
  };
  s4Foot.getCell(4).value = Number(s4Total.toFixed(2));
  s4Foot.getCell(4).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s4Foot.getCell(4).numFmt = SAR_ACCOUNTING_FMT;
  s4Foot.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' };
  s4Foot.getCell(4).border = {
    top: { style: 'thin', color: { argb: BORDER_DARK } },
    bottom: { style: 'medium', color: { argb: BORDER_DARK } },
  };
  curRow += 2;

  // =========================================================================
  // SECTION 5: Reservation Cancellations
  // Merged A:B Teal Header + 1 summary row (Revenue Loss | SAR X,XXX.XX)
  // =========================================================================
  ws.mergeCells(curRow, 1, curRow, 2);
  const s5Head = ws.getCell(curRow, 1);
  s5Head.value = 'Reservation Cancellations';
  s5Head.font = {
    name: FORMAL_FONT_NAME,
    bold: true,
    size: 10,
    color: { argb: 'FFFFFFFF' },
  };
  s5Head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TEAL_HEADER } };
  s5Head.alignment = { vertical: 'middle', horizontal: 'center' };
  applyCellBorder(ws.getCell(curRow, 1), BORDER_BLUE);
  applyCellBorder(ws.getCell(curRow, 2), BORDER_BLUE);
  ws.getRow(curRow).height = 19;
  curRow++;

  const s5Row = ws.getRow(curRow);
  s5Row.height = 18;
  s5Row.getCell(1).value = 'Revenue Loss';
  s5Row.getCell(1).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s5Row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
  applyCellBorder(s5Row.getCell(1), BORDER_DARK, 'thin', 'medium');

  s5Row.getCell(2).value = Number(
    (Number(comp.reservationCancellations.revenueLoss) || 0).toFixed(2)
  );
  s5Row.getCell(2).font = { name: FORMAL_FONT_NAME, bold: true, size: 10 };
  s5Row.getCell(2).numFmt = SAR_ACCOUNTING_FMT;
  s5Row.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
  applyCellBorder(s5Row.getCell(2), BORDER_DARK, 'thin', 'medium');

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function exportFullBackupExcel(db: AppDatabase): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();

  // Sheet 1: Opportunities
  const oppWs = wb.addWorksheet('Opportunities');
  oppWs.columns = [
    { header: 'ID', key: 'id', width: 12 },
    { header: 'Category', key: 'category', width: 18 },
    { header: 'Status', key: 'status', width: 18 },
    { header: 'Client', key: 'clientName', width: 24 },
    { header: 'Arrival', key: 'arrivalDate', width: 13 },
    { header: 'Departure', key: 'departureDate', width: 13 },
    { header: 'Total (SAR)', key: 'totalAmount', width: 15 },
    { header: 'OPERA #', key: 'operaConfirmationNo', width: 15 },
  ];
  styleHeaderRow(oppWs.getRow(1));
  db.opportunities.forEach((o) => oppWs.addRow(o));

  // Sheet 2: PM Folios
  const pmWs = wb.addWorksheet('PM_Folios');
  pmWs.columns = [
    { header: 'PM #', key: 'pmNumber', width: 14 },
    { header: 'Account', key: 'accountName', width: 28 },
    { header: 'Department', key: 'department', width: 16 },
    { header: 'Amount (SAR)', key: 'amount', width: 16 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Due Date', key: 'dueDate', width: 14 },
  ];
  styleHeaderRow(pmWs.getRow(1));
  db.pmFolios.forEach((p) => pmWs.addRow(p));

  // Sheet 3: Matrix
  const mxWs = wb.addWorksheet('Matrix');
  mxWs.columns = [
    { header: 'RATE_CODE', key: 'rateCode', width: 18 },
    { header: 'ARRIVAL', key: 'arrival', width: 14 },
    { header: 'DEPARTURE', key: 'departure', width: 14 },
    { header: 'FULL_NAME', key: 'fullName', width: 24 },
    { header: 'REVENUE', key: 'revenue', width: 14 },
  ];
  styleHeaderRow(mxWs.getRow(1));
  db.matrixReport.rows.forEach((r) => mxWs.addRow(r));

  // Sheet 4: Journal
  const jrWs = wb.addWorksheet('Journal');
  jrWs.columns = [
    { header: 'Date', key: 'date', width: 12 },
    { header: 'Trn Code', key: 'trnCode', width: 12 },
    { header: 'Description', key: 'description', width: 28 },
    { header: 'Category', key: 'category', width: 16 },
    { header: 'Net Amount', key: 'netAmount', width: 14 },
  ];
  styleHeaderRow(jrWs.getRow(1));
  db.journalReport.entries.forEach((e) => jrWs.addRow(e));

  // Sheet 5: Cancelled
  const cnWs = wb.addWorksheet('Cancelled');
  cnWs.columns = [
    { header: 'Conf #', key: 'confirmationNo', width: 15 },
    { header: 'Guest', key: 'guestName', width: 22 },
    { header: 'Nights', key: 'nights', width: 10 },
    { header: 'Loss (SAR)', key: 'revenueLoss', width: 15 },
  ];
  styleHeaderRow(cnWs.getRow(1));
  db.cancelledReport.rows.forEach((c) => cnWs.addRow(c));

  return Buffer.from(await wb.xlsx.writeBuffer());
}
