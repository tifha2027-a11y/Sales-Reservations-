import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import type {
  CancelledReportData,
  CancelledReservationRow,
  ComprehensiveReportData,
  JournalEntry,
  JournalReportData,
  MatrixDetailRow,
  MatrixReportData,
  MatrixSegmentRow,
} from '../src/types/system.ts';

interface TextCell {
  str: string;
  x: number;
  y: number;
}

interface TextLine {
  page: number;
  y: number;
  cells: TextCell[];
  fullText: string;
}

function parseNumberSafe(raw: string): number {
  if (!raw) return 0;
  let cleaned = raw.trim().replace(/,/g, '').replace(/\bSAR\b|\bSR\b/gi, '').trim();
  let negative = false;
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) {
    negative = true;
    cleaned = cleaned.slice(1, -1).trim();
  }
  if (cleaned.endsWith('-') && cleaned.length > 1) {
    negative = true;
    cleaned = cleaned.slice(0, -1).trim();
  }
  if (cleaned.startsWith('-')) {
    negative = true;
    cleaned = cleaned.slice(1).trim();
  }
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    const match = cleaned.match(/^(\d+(?:\.\d+)?)$/);
    if (!match) return 0;
  }
  const num = Number.parseFloat(cleaned);
  if (Number.isNaN(num)) return 0;
  return negative ? -Math.abs(num) : num;
}

const DATE_TOKEN_REGEX =
  /\b(?:\d{4}[-/.]\d{2}[-/.]\d{2}|\d{2}[-/.]\d{2}[-/.]\d{2,4}|\d{1,2}[-/.][A-Za-z]{3}[-/.]\d{2,4})\b/;
const DATE_GLOBAL_REGEX =
  /\b(?:\d{4}[-/.]\d{2}[-/.]\d{2}|\d{2}[-/.]\d{2}[-/.]\d{2,4}|\d{1,2}[-/.][A-Za-z]{3}[-/.]\d{2,4})\b/g;

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function parseFlexibleDate(raw: string): Date | null {
  if (!raw) return null;
  const s = raw.trim();
  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  }
  // DD-MMM-YY or DD-MMM-YYYY
  m = s.match(/^(\d{1,2})[-/.]([A-Za-z]{3})[-/.](\d{2,4})$/);
  if (m) {
    const mon = MONTH_MAP[m[2].toLowerCase()];
    if (mon !== undefined) {
      let yr = Number(m[3]);
      if (yr < 100) yr += 2000;
      return new Date(Date.UTC(yr, mon, Number(m[1])));
    }
  }
  // DD/MM/YYYY or DD-MM-YY or DD.MM.YY
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    let yr = Number(m[3]);
    if (yr < 100) yr += 2000;
    return new Date(Date.UTC(yr, Number(m[2]) - 1, Number(m[1])));
  }
  return null;
}

function diffDaysSafe(startStr: string, endStr: string): number {
  const s = parseFlexibleDate(startStr);
  const e = parseFlexibleDate(endStr);
  if (!s || !e) return 0;
  const diff = Math.round((e.getTime() - s.getTime()) / 86400000);
  return diff > 0 ? diff : 0;
}

function isSummaryLine(text: string): boolean {
  return /\b(sub\s*total|grand\s*total|page\s+total|total\s+\d{3,4}|report\s+total)\b/i.test(
    text
  );
}

async function extractPdfLines(buffer: Buffer): Promise<TextLine[]> {
  // Verify PDF magic header
  if (buffer.length < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error(
      'الملف المرفوع ليس ملف PDF صالحاً صادراً من نظام OPERA. / Uploaded file is not a valid PDF document.'
    );
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const lines: TextLine[] = [];
  let totalChars = 0;

  for (let p = 1; p <= pdfDoc.numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();
    const rawItems: TextCell[] = [];

    for (const item of content.items) {
      if ('str' in item && typeof item.str === 'string') {
        const trimmed = item.str.trim();
        if (!trimmed) continue;
        totalChars += trimmed.length;
        const x = Array.isArray(item.transform) ? Number(item.transform[4]) : 0;
        const y = Array.isArray(item.transform) ? Number(item.transform[5]) : 0;
        rawItems.push({ str: trimmed, x, y });
      }
    }

    // Sort top-to-bottom (higher Y first in PDF coords), then left-to-right (lower X)
    rawItems.sort((a, b) => {
      if (Math.abs(b.y - a.y) > 3.5) return b.y - a.y;
      return a.x - b.x;
    });

    const pageRows: TextLine[] = [];
    for (const cell of rawItems) {
      const last = pageRows[pageRows.length - 1];
      if (last && Math.abs(last.y - cell.y) <= 3.5) {
        last.cells.push(cell);
      } else {
        pageRows.push({ page: p, y: cell.y, cells: [cell], fullText: '' });
      }
    }

    for (const row of pageRows) {
      row.cells.sort((a, b) => a.x - b.x);
      row.fullText = row.cells.map((c) => c.str).join(' ');
      lines.push(row);
    }
  }

  if (totalChars < 25) {
    throw new Error(
      'هذا الملف ممسوح ضوئياً كصورة ولا يحتوي على نص قابل للاستخراج من نظام OPERA. يرجى تصدير تقرير نصي (Text PDF). / Scanned image PDFs without selectable text are not supported.'
    );
  }

  return lines;
}

function findColumnByX(
  x: number,
  anchors: Array<{ key: string; x: number }>
): string | null {
  if (anchors.length === 0) return null;
  let best = anchors[0];
  let minDist = Math.abs(x - best.x);
  for (let i = 1; i < anchors.length; i++) {
    const dist = Math.abs(x - anchors[i].x);
    if (dist < minDist) {
      minDist = dist;
      best = anchors[i];
    }
  }
  return minDist <= 85 ? best.key : null;
}

export async function parseMatrixPdf(
  buffer: Buffer,
  fileName: string
): Promise<MatrixReportData> {
  const lines = await extractPdfLines(buffer);
  const fullDocUpper = lines.map((l) => l.fullText.toUpperCase()).join('\n');

  // Guardrail against accidentally uploading Journal PDF into Matrix slot
  if (
    fullDocUpper.includes('TRN. CODE') &&
    fullDocUpper.includes('DEBIT') &&
    fullDocUpper.includes('CREDIT') &&
    !fullDocUpper.includes('RATE_CODE')
  ) {
    throw new Error(
      'تم فحص الملف وتبين أنه تقرير Journal By Transaction Code وليس تقرير Matrix. يرجى رفعه في صفحة Room Packages & Upselling.'
    );
  }

  const rows: MatrixDetailRow[] = [];
  const marketMap = new Map<string, { nights: number; revenue: number }>();

  let anchors: Array<{ key: string; x: number }> = [];
  let crossTabCols: Array<{ code: string; x: number }> = [];
  let grandNights = 0;
  let grandRevenue = 0;

  for (const line of lines) {
    const upper = line.fullText.toUpperCase();

    // Detect standard detail header: RATE_CODE ARRIVAL DEPARTURE FULL_NAME ROOM_CATEGORY_LABEL REVENUE
    if (
      upper.includes('RATE_CODE') ||
      upper.includes('RATE CODE') ||
      (upper.includes('ARRIVAL') && upper.includes('DEPARTURE') && !upper.includes('CANCELL')) ||
      (upper.includes('FULL_NAME') && upper.includes('REVENUE'))
    ) {
      anchors = [];
      for (const c of line.cells) {
        const k = c.str.toUpperCase();
        if (k.includes('RATE')) anchors.push({ key: 'rateCode', x: c.x });
        else if (k.includes('ARRIVAL')) anchors.push({ key: 'arrival', x: c.x });
        else if (k.includes('DEPART')) anchors.push({ key: 'departure', x: c.x });
        else if (k.includes('FULL_NAME') || k.includes('GUEST') || k.includes('NAME'))
          anchors.push({ key: 'fullName', x: c.x });
        else if (k.includes('ROOM_CATEGORY') || k.includes('CATEGORY') || k.includes('ROOM'))
          anchors.push({ key: 'roomCategoryLabel', x: c.x });
        else if (k.includes('NIGHT')) anchors.push({ key: 'nights', x: c.x });
        else if (k.includes('REVENUE') || k.includes('AMOUNT') || k.includes('TOTAL'))
          anchors.push({ key: 'revenue', x: c.x });
        else if (k.includes('ADR')) anchors.push({ key: 'adr', x: c.x });
      }
      continue;
    }

    // Detect cross-tab rate code header row (never match lines that contain reservation dates)
    if (
      crossTabCols.length === 0 &&
      !DATE_TOKEN_REGEX.test(line.fullText) &&
      line.cells.length >= 2 &&
      line.cells.some((c) => /^(IDOT[A-Z0-9]+|CORP[A-Z0-9]+|RACK|BAR)$/i.test(c.str))
    ) {
      crossTabCols = line.cells
        .filter((c) => /^[A-Za-z0-9_-]{3,16}$/.test(c.str))
        .map((c) => ({ code: c.str, x: c.x }));
      continue;
    }

    // Capture documented Grand Total
    if (/grand\s*total|report\s*total/i.test(line.fullText)) {
      const nums = line.cells
        .map((c) => parseNumberSafe(c.str))
        .filter((n) => n > 0);
      if (nums.length >= 2) {
        grandNights = Math.round(nums[0]);
        grandRevenue = Number(nums[nums.length - 1].toFixed(2));
      } else if (nums.length === 1) {
        grandRevenue = Number(nums[0].toFixed(2));
      }
      continue;
    }

    // Skip Sub Totals and page footers
    if (isSummaryLine(line.fullText) || /^page\s+\d+/i.test(line.fullText)) {
      continue;
    }

    // Parse anchored detail row
    if (anchors.length >= 3) {
      const record: Record<string, string[]> = {};
      for (const cell of line.cells) {
        const col = findColumnByX(cell.x, anchors);
        if (col) {
          record[col] = record[col] || [];
          record[col].push(cell.str);
        }
      }

      let arrival = (record.arrival || []).join(' ').trim();
      let departure = (record.departure || []).join(' ').trim();
      let rateCode = (record.rateCode || []).join(' ').trim();
      const fullName = (record.fullName || []).join(' ').trim();
      const roomCategoryLabel = (record.roomCategoryLabel || []).join(' ').trim();
      const revenue = parseNumberSafe((record.revenue || []).join(''));
      let nights = Math.round(parseNumberSafe((record.nights || []).join('')));

      // If PDF merged RATE_CODE and ARRIVAL into one cell (e.g. "Stay & Dine 2026-12-04")
      if (!arrival && rateCode) {
        const embeddedArr = rateCode.match(DATE_TOKEN_REGEX);
        if (embeddedArr) {
          arrival = embeddedArr[0];
          rateCode = rateCode.replace(embeddedArr[0], '').trim();
        }
      }
      if (!departure && arrival) {
        const pair = arrival.match(DATE_GLOBAL_REGEX);
        if (pair && pair.length >= 2) {
          arrival = pair[0] || arrival;
          departure = pair[1] || '';
        }
      }

      if (!nights && arrival && departure) {
        nights = diffDaysSafe(arrival, departure);
      }

      if ((rateCode || fullName) && (revenue !== 0 || nights > 0)) {
        const safeNights = Math.max(1, nights || 1);
        const adr = Number((revenue / safeNights).toFixed(2));
        rows.push({
          id: `mx-${rows.length + 1}`,
          rateCode: rateCode || 'STANDARD',
          arrival: arrival || '-',
          departure: departure || '-',
          fullName: fullName || '-',
          roomCategoryLabel: roomCategoryLabel || '-',
          nights: safeNights,
          revenue,
          adr,
        });

        const segKey = rateCode || 'General';
        const prev = marketMap.get(segKey) || { nights: 0, revenue: 0 };
        marketMap.set(segKey, {
          nights: prev.nights + safeNights,
          revenue: Number((prev.revenue + revenue).toFixed(2)),
        });
      }
      continue;
    }

    // Fallback pattern match for line-based reservation / rate matrix rows
    const dates = line.fullText.match(DATE_GLOBAL_REGEX) || [];
    if (dates.length >= 2) {
      const nums = (line.fullText.match(/-?\d[\d,]*\.\d{2}-?/g) || []).map((m) =>
        parseNumberSafe(m)
      );
      const revenue = nums.length > 0 ? nums[nums.length - 1] : 0;
      const dArr = dates[0] || '';
      const dDep = dates[1] || '';
      const calcFromDates = diffDaysSafe(dArr, dDep);
      const nights =
        calcFromDates > 0
          ? calcFromDates
          : nums.length > 1 && nums[0] > 0 && nums[0] < 100
          ? Math.round(nums[0])
          : 1;

      const arrIdx = line.fullText.indexOf(dArr);
      const depIdx = line.fullText.indexOf(dDep, arrIdx + dArr.length);
      const rateToken =
        (arrIdx > 0 ? line.fullText.slice(0, arrIdx).trim() : '') ||
        line.cells[0]?.str ||
        'RATE';

      const tailRaw =
        depIdx >= 0
          ? line.fullText
              .slice(depIdx + dDep.length)
              .replace(/-?\d[\d,]*\.\d{2}-?/g, '')
              .trim()
          : '';
      const segments = tailRaw.split(/\s{2,}/).filter(Boolean);
      const guestToken = segments[0] || tailRaw || '-';
      const roomCategoryToken = segments.slice(1).join(' ') || 'Standard Room';

      rows.push({
        id: `mx-${rows.length + 1}`,
        rateCode: rateToken,
        arrival: dArr || '-',
        departure: dDep || '-',
        fullName: guestToken,
        roomCategoryLabel: roomCategoryToken,
        nights,
        revenue,
        adr: Number((revenue / Math.max(1, nights)).toFixed(2)),
      });

      const prev = marketMap.get(rateToken) || { nights: 0, revenue: 0 };
      marketMap.set(rateToken, {
        nights: prev.nights + nights,
        revenue: Number((prev.revenue + revenue).toFixed(2)),
      });
    } else if (crossTabCols.length > 0 && line.cells.length >= 2) {
      // Cross-tab segment row
      const label = line.cells[0].str;
      let segNights = 0;
      let segRev = 0;
      for (let i = 1; i < line.cells.length; i++) {
        const val = parseNumberSafe(line.cells[i].str);
        if (val > 0 && val < 300 && Number.isInteger(val)) segNights += val;
        else if (val >= 300) segRev += val;
      }
      if (segRev > 0 || segNights > 0) {
        const prev = marketMap.get(label) || { nights: 0, revenue: 0 };
        marketMap.set(label, {
          nights: prev.nights + segNights,
          revenue: Number((prev.revenue + segRev).toFixed(2)),
        });
      }
    }
  }

  if (rows.length === 0 && marketMap.size === 0) {
    throw new Error(
      'لم يتم العثور على بيانات تقرير Matrix صالحة داخل ملف الـ PDF. تأكد من رفع تقرير Revenue Details / Matrix الصحيح. / No valid OPERA Matrix data found.'
    );
  }

  const marketSegments: MatrixSegmentRow[] = Array.from(marketMap.entries()).map(
    ([segment, stats]) => ({
      segment,
      nights: stats.nights,
      revenue: stats.revenue,
      adr: stats.nights > 0 ? Number((stats.revenue / stats.nights).toFixed(2)) : 0,
    })
  );

  const calcNights =
    rows.length > 0
      ? rows.reduce((s, r) => s + r.nights, 0)
      : marketSegments.reduce((s, m) => s + m.nights, 0);
  const calcRev = Number(
    (rows.length > 0
      ? rows.reduce((s, r) => s + r.revenue, 0)
      : marketSegments.reduce((s, m) => s + m.revenue, 0)
    ).toFixed(2)
  );
  const totalNights = grandNights || calcNights;
  const totalRevenue = grandRevenue || calcRev;
  const adr = totalNights > 0 ? Number((totalRevenue / totalNights).toFixed(2)) : 0;

  return {
    fileName,
    uploadedAt: new Date().toISOString(),
    totalNights,
    totalRevenue,
    adr,
    marketSegments,
    rows,
  };
}

function classifyJournalEntry(
  trnCode: string,
  description: string,
  note: string
): 'Room Package' | 'Upselling' | 'Other' {
  const combined = `${trnCode} ${description} ${note}`.toLowerCase();
  if (
    /\b(1055|1013|1014)\b/.test(trnCode) ||
    combined.includes('upsell') ||
    combined.includes('extra bed') ||
    combined.includes('executive suite') ||
    combined.includes('upgrade')
  ) {
    return 'Upselling';
  }
  if (
    /\b(2008|2038|2068)\b/.test(trnCode) ||
    combined.includes('na pkgs') ||
    combined.includes('package') ||
    combined.includes('breakfast') ||
    combined.includes('b/fast') ||
    combined.includes('dinner') ||
    combined.includes('lunch')
  ) {
    return 'Room Package';
  }
  return 'Other';
}

export async function parseJournalPdf(
  buffer: Buffer,
  fileName: string
): Promise<JournalReportData> {
  const lines = await extractPdfLines(buffer);
  const fullDocUpper = lines.map((l) => l.fullText.toUpperCase()).join('\n');

  if (
    (fullDocUpper.includes('RATE_CODE') || fullDocUpper.includes('ROOM_CATEGORY_LABEL')) &&
    !fullDocUpper.includes('DEBIT') &&
    !fullDocUpper.includes('TRN')
  ) {
    throw new Error(
      'تم فحص الملف وتبين أنه تقرير Matrix وليس Journal By Transaction Code. يرجى رفعه في صفحة تفاصيل الإيراد (Matrix).'
    );
  }

  const entries: JournalEntry[] = [];
  let anchors: Array<{ key: string; x: number }> = [];

  for (const line of lines) {
    const upper = line.fullText.toUpperCase();

    // Anchor columns on Journal header
    if (
      upper.includes('TRN') &&
      (upper.includes('DEBIT') || upper.includes('CREDIT')) &&
      upper.includes('DATE')
    ) {
      anchors = [];
      for (const c of line.cells) {
        const t = c.str.toUpperCase();
        if (t === 'DATE') anchors.push({ key: 'date', x: c.x });
        else if (t === 'TIME') anchors.push({ key: 'time', x: c.x });
        else if (t.includes('ROOM')) anchors.push({ key: 'roomNo', x: c.x });
        else if (t === 'NAME') anchors.push({ key: 'name', x: c.x });
        else if (t.includes('TRN')) anchors.push({ key: 'trnCode', x: c.x });
        else if (t.includes('DESC')) anchors.push({ key: 'description', x: c.x });
        else if (t === 'CURR') anchors.push({ key: 'curr', x: c.x });
        else if (t === 'DEBIT') anchors.push({ key: 'debit', x: c.x });
        else if (t === 'CREDIT') anchors.push({ key: 'credit', x: c.x });
        else if (t.includes('CASH')) anchors.push({ key: 'cashId', x: c.x });
        else if (t.includes('USER')) anchors.push({ key: 'userName', x: c.x });
      }
      continue;
    }

    if (isSummaryLine(line.fullText) || /^page\s+\d+/i.test(line.fullText)) {
      continue;
    }

    // Match ledger row starting with Date (DD-MM-YY, DD/MM/YYYY, DD.MM.YY, DD-MMM-YY, or YYYY-MM-DD)
    const startsWithDate = DATE_TOKEN_REGEX.test(line.cells[0]?.str || '');

    // Wrapped continuation note like [NA Pkgs ...]
    if (
      entries.length > 0 &&
      !startsWithDate &&
      (line.fullText.startsWith('[') ||
        /\[NA\s+Pkgs/i.test(line.fullText) ||
        (line.cells.length <= 4 &&
          !line.cells.some((c) => /-?\d[\d,]*\.\d{2}-?/.test(c.str))))
    ) {
      const prev = entries[entries.length - 1];
      prev.note = prev.note ? `${prev.note} ${line.fullText}` : line.fullText;
      prev.category = classifyJournalEntry(prev.trnCode, prev.description, prev.note);
      continue;
    }

    if (startsWithDate) {
      if (anchors.length >= 5) {
        const cols: Record<string, string[]> = {};
        for (const c of line.cells) {
          const key = findColumnByX(c.x, anchors);
          if (key) {
            cols[key] = cols[key] || [];
            cols[key].push(c.str);
          }
        }
        const debit = parseNumberSafe((cols.debit || []).join(''));
        const credit = Math.abs(parseNumberSafe((cols.credit || []).join('')));
        const netAmount = Number((debit - credit).toFixed(2));
        const trnCode = (cols.trnCode || []).join(' ').trim();
        const description = (cols.description || []).join(' ').trim();
        const entry: JournalEntry = {
          id: `jr-${entries.length + 1}`,
          date: (cols.date || []).join(' ').trim() || line.cells[0]?.str || '',
          time: (cols.time || []).join(' ').trim(),
          roomNo: (cols.roomNo || []).join(' ').trim(),
          name: (cols.name || []).join(' ').trim(),
          trnCode,
          description,
          curr: (cols.curr || []).join(' ').trim() || 'SAR',
          debit,
          credit,
          netAmount,
          cashId: (cols.cashId || []).join(' ').trim(),
          userName: (cols.userName || []).join(' ').trim(),
          note: '',
          category: classifyJournalEntry(trnCode, description, ''),
        };
        entries.push(entry);
      } else {
        // Fallback regex line parse including trailing minus amounts like 381.75-
        const dateMatch = line.fullText.match(DATE_TOKEN_REGEX);
        const timeMatch = line.fullText.match(/\b(\d{2}:\d{2})\b/);
        const trnMatch = line.fullText.match(/\b(\d{4})\b/);
        const moneyMatches = line.fullText.match(/-?\d[\d,]*\.\d{2}-?/g) || [];
        const debit = moneyMatches.length >= 1 ? parseNumberSafe(moneyMatches[0] || '') : 0;
        const credit =
          moneyMatches.length >= 2 ? Math.abs(parseNumberSafe(moneyMatches[1] || '')) : 0;
        const netAmount = Number((debit - credit).toFixed(2));
        const trnCode = trnMatch ? trnMatch[1] : '';

        const trnIdx = trnMatch ? line.fullText.indexOf(trnMatch[0]) : -1;
        const firstMoneyIdx =
          moneyMatches.length > 0 ? line.fullText.indexOf(moneyMatches[0] || '') : -1;
        const descSlice =
          trnIdx >= 0 && firstMoneyIdx > trnIdx
            ? line.fullText.slice(trnIdx + trnCode.length, firstMoneyIdx).trim()
            : line.fullText;

        const roomMatch = line.fullText.match(/\b\d{2}:\d{2}\s+(\d{2,4})\s+(.+?)\s+\d{4}\b/);
        const roomNo = roomMatch ? roomMatch[1] : line.cells[2]?.str || '';
        const guestName = roomMatch ? roomMatch[2].trim() : line.cells[3]?.str || '';

        entries.push({
          id: `jr-${entries.length + 1}`,
          date: dateMatch ? dateMatch[0] : line.cells[0]?.str || '',
          time: timeMatch ? timeMatch[1] : '',
          roomNo,
          name: guestName,
          trnCode,
          description: descSlice || line.fullText,
          curr: 'SAR',
          debit,
          credit,
          netAmount,
          cashId: '',
          userName: '',
          note: '',
          category: classifyJournalEntry(trnCode, descSlice || line.fullText, ''),
        });
      }
    }
  }

  if (entries.length === 0) {
    throw new Error(
      'لم يتم العثور على قيود يومية صالحة داخل تقرير Journal By Transaction Code. / No valid OPERA Journal transactions found.'
    );
  }

  const roomPackageTotal = Number(
    entries
      .filter((e) => e.category === 'Room Package')
      .reduce((s, e) => s + e.netAmount, 0)
      .toFixed(2)
  );
  const upsellingTotal = Number(
    entries
      .filter((e) => e.category === 'Upselling')
      .reduce((s, e) => s + e.netAmount, 0)
      .toFixed(2)
  );
  const grandNetTotal = Number(
    entries.reduce((s, e) => s + e.netAmount, 0).toFixed(2)
  );

  return {
    fileName,
    uploadedAt: new Date().toISOString(),
    entries,
    roomPackageTotal,
    upsellingTotal,
    grandNetTotal,
  };
}

export async function parseCancelledPdf(
  buffer: Buffer,
  fileName: string
): Promise<CancelledReportData> {
  const lines = await extractPdfLines(buffer);
  const fullDocUpper = lines.map((l) => l.fullText.toUpperCase()).join('\n');

  if (
    fullDocUpper.includes('TRN. CODE') &&
    fullDocUpper.includes('DEBIT') &&
    !fullDocUpper.includes('CANCELL')
  ) {
    throw new Error(
      'تم فحص الملف وتبين أنه تقرير Journal وليس تقرير الحجوزات الملغاة (Cancelled Reservations).'
    );
  }

  const rows: CancelledReservationRow[] = [];
  let grandTotalNights = 0;
  let grandTotalLoss = 0;

  for (const line of lines) {
    const text = line.fullText;

    if (/grand\s*total|report\s*total/i.test(text)) {
      const nums = line.cells
        .map((c) => parseNumberSafe(c.str))
        .filter((n) => n > 0);
      if (nums.length >= 2) {
        grandTotalNights = Math.round(nums[0]);
        grandTotalLoss = Number(nums[nums.length - 1].toFixed(2));
      } else if (nums.length === 1) {
        grandTotalLoss = Number(nums[0].toFixed(2));
      }
      continue;
    }

    if (
      isSummaryLine(text) ||
      /^(confirmation|guest|revenue|total\s*nights|loss)/i.test(text)
    ) {
      continue;
    }

    // Match row with confirmation number (6-10 digits)
    const confMatch = text.match(/\b(\d{6,10})\b/);
    if (confMatch) {
      const confirmationNo = confMatch[1];
      const dates = text.match(DATE_GLOBAL_REGEX) || [];
      const moneyMatches = text.match(/\d[\d,]*\.\d{2}-?/g) || [];
      const revenueLoss =
        moneyMatches.length > 0
          ? Math.abs(parseNumberSafe(moneyMatches[moneyMatches.length - 1]))
          : 0;
      const nightsCell = line.cells.find(
        (c) => /^\d{1,2}$/.test(c.str) && Number(c.str) > 0 && Number(c.str) < 60
      );
      const calcNights = dates.length >= 2 ? diffDaysSafe(dates[0] || '', dates[1] || '') : 0;
      const nights = nightsCell ? Number(nightsCell.str) : Math.max(1, calcNights || 1);

      const rateCell = line.cells.find((c) =>
        /^(IDOT[A-Z0-9]+|CORP[A-Z0-9]+|Stay.*|RACK|BAR|Tow\s*nights)$/i.test(c.str)
      );

      const nameTokens = line.cells
        .filter(
          (c) =>
            c.str !== confirmationNo &&
            !/^\d/.test(c.str) &&
            !DATE_TOKEN_REGEX.test(c.str) &&
            c.str !== rateCell?.str
        )
        .map((c) => c.str);

      rows.push({
        id: `cn-${rows.length + 1}`,
        confirmationNo,
        guestName: nameTokens.slice(0, 3).join(' ') || 'Guest',
        rateCode: rateCell?.str || 'STANDARD',
        arrival: dates[0] || '-',
        departure: dates[1] || '-',
        nights,
        cancellationReason: nameTokens.slice(3).join(' ') || 'Cancelled in OPERA',
        revenueLoss,
      });
    }
  }

  if (rows.length === 0) {
    throw new Error(
      'لم يتم العثور على حجوزات ملغاة صالحة داخل ملف الـ PDF. / No valid OPERA Cancelled Reservations found.'
    );
  }

  const summedNights = rows.reduce((s, r) => s + r.nights, 0);
  const summedLoss = Number(rows.reduce((s, r) => s + r.revenueLoss, 0).toFixed(2));

  return {
    fileName,
    uploadedAt: new Date().toISOString(),
    grandTotalNights: grandTotalNights || summedNights,
    grandTotalLoss: grandTotalLoss || summedLoss,
    rows,
  };
}

function inferUpsellingTag(description: string, trnCode: string): string {
  const lower = `${trnCode} ${description}`.toLowerCase();
  if (lower.includes('extra bed') || trnCode === '1055') return 'Extra Bed';
  if (lower.includes('breakfast') || lower.includes('b/fast') || trnCode === '2008')
    return 'US B/FAST';
  if (lower.includes('dinner') || trnCode === '2068') return 'US DINNER';
  if (lower.includes('lunch') || trnCode === '2038') return 'US LUNCH';
  return description || 'Package';
}

export function syncComprehensiveFromReports(
  matrix: MatrixReportData,
  journal: JournalReportData,
  cancelled: CancelledReportData,
  honeymoonKeywords: string[]
): ComprehensiveReportData {
  const upsellingPackages = journal.entries
    .filter(
      (e) =>
        e.category === 'Room Package' ||
        (e.category === 'Upselling' &&
          !/1013|1014|executive/i.test(`${e.trnCode} ${e.description}`))
    )
    .filter((e) => e.netAmount !== 0)
    .map((e, idx) => ({
      id: `up-${idx + 1}`,
      productDesc: `${e.description} (${e.trnCode || 'PKG'})`,
      guestName: e.name || e.description || '-',
      adults: 2,
      arrival: e.date,
      nights: 1,
      amount: e.netAmount,
      packageTag: inferUpsellingTag(e.description, e.trnCode),
    }));

  const upsellExecutiveSuite = journal.entries
    .filter(
      (e) =>
        e.category === 'Upselling' &&
        /1013|1014|executive|suite/i.test(`${e.trnCode} ${e.description}`)
    )
    .filter((e) => e.netAmount !== 0)
    .map((e, idx) => ({
      id: `ues-${idx + 1}`,
      productDesc: `${e.description} (${e.trnCode || 'UPG'})`,
      arrival: e.date,
      departure: e.date,
      quantity: 1,
      amount: e.netAmount,
    }));

  const stayAndDine = matrix.rows
    .filter((r) => /stay\s*(?:&|and)?\s*dine/i.test(`${r.rateCode} ${r.roomCategoryLabel}`))
    .map((r, idx) => ({
      id: `sd-${idx + 1}`,
      rateCode: r.rateCode,
      arrival: r.arrival,
      departure: r.departure,
      fullName: r.fullName,
      roomCategoryLabel: r.roomCategoryLabel,
      nights: r.nights,
      amount: r.revenue,
    }));

  const normalizedKeywords = honeymoonKeywords
    .map((k) => k.toLowerCase().trim())
    .filter(Boolean);
  const honeymoonersOffer = matrix.rows
    .filter((r) =>
      normalizedKeywords.some((kw) =>
        `${r.rateCode} ${r.roomCategoryLabel}`.toLowerCase().includes(kw)
      )
    )
    .map((r, idx) => ({
      id: `hm-${idx + 1}`,
      rateCode: r.rateCode,
      arrival: r.arrival,
      departure: r.departure,
      fullName: r.fullName,
      nights: r.nights,
      amount: r.revenue,
    }));

  return {
    lastSyncedAt: new Date().toISOString(),
    upsellingPackages,
    upsellExecutiveSuite,
    stayAndDine,
    honeymoonersOffer,
    reservationCancellations: {
      totalNights: cancelled.grandTotalNights,
      revenueLoss: cancelled.grandTotalLoss,
      note: `Synced from ${cancelled.fileName}`,
    },
  };
}

/**
 * Generates a lightweight valid PDF sample OPERA Matrix report buffer
 * so users can download and test the PDF Matrix upload flow immediately.
 */
export function buildSampleMatrixPdfBuffer(): Buffer {
  const lines = [
    'Commercial Operations - OPERA Revenue Details (Matrix)',
    'RATE_CODE   ARRIVAL      DEPARTURE    FULL_NAME          ROOM_CATEGORY_LABEL    REVENUE',
    'IDOTHHNM    2026-12-03   2026-12-05   Alharbi, Tariq     King Junior Suite      2680.00',
    'Tow nights  2026-12-05   2026-12-07   Alzahrani, Saad    Executive Suite        2950.00',
    'Stay & Dine 2026-12-04   2026-12-07   Alqurashi, Maha    Twin Deluxe Mountain   2820.00',
    'Stay & Dine 2026-12-06   2026-12-08   Almaliki, Omar     King Classic Room      1780.00',
    'CORP01      2026-12-02   2026-12-06   Alghamdi, Nasser   King Classic Room      3480.00',
    'Grand Total 13 nights                                                            13710.00',
  ];

  const streamContent = [
    'BT',
    '/F1 10 Tf',
    ...lines.map((txt, i) => `1 0 0 1 40 ${750 - i * 22} Tm (${txt.replace(/[()\\]/g, '')}) Tj`),
    'ET',
  ].join('\n');

  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(streamContent, 'ascii')} >> stream\n${streamContent}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier >> endobj',
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'ascii'));
    body += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(body, 'ascii');
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(body, 'ascii');
}
