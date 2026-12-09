import * as XLSX from "xlsx";

export const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel Serverless safe)
export const MAX_SHEETS_PER_WORKBOOK = 25;
export const MAX_ROWS_PER_SHEET = 25000;

const ALLOWED_EXTENSIONS = new Set(["xlsx", "xls", "csv", "ods", "tsv"]);
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function getFileExtension(filename = "") {
  const parts = String(filename).toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() : "";
}

export function isSupportedSpreadsheet(filename = "") {
  return ALLOWED_EXTENSIONS.has(getFileExtension(filename));
}

export function slugify(input, fallback = "sheet") {
  const slug = String(input || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
}

function sanitizeColumnKey(rawKey, index, usedKeys) {
  let key = String(rawKey ?? "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^\w.-]/g, "");

  if (!key) {
    key = `col_${index + 1}`;
  }
  if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
    key = `field_${key}`;
  }

  let candidate = key;
  let counter = 2;
  while (usedKeys.has(candidate)) {
    candidate = `${key}_${counter}`;
    counter += 1;
  }
  usedKeys.add(candidate);
  return candidate;
}

function normalizeCellValue(val) {
  if (val === undefined || val === null || val === "") {
    return null;
  }
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val.toISOString();
  }
  if (typeof val === "number") {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === "boolean") {
    return val;
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed === "" ? null : trimmed;
  }
  return String(val);
}

function inferValueType(val) {
  if (val === null || val === undefined) return "null";
  if (typeof val === "boolean") return "boolean";
  if (typeof val === "number") return "number";
  if (typeof val === "string") {
    if (/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}.*)?$/.test(val)) return "date";
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return "email";
    if (/^https?:\/\/\S+$/i.test(val)) return "url";
    return "string";
  }
  return "string";
}

export function inferSchema(columns, rows) {
  return columns.map((col) => {
    const typeCounts = new Map();
    let nullCount = 0;
    const samples = [];

    for (const row of rows) {
      const val = row[col.key];
      if (val === null || val === undefined) {
        nullCount += 1;
        continue;
      }
      if (samples.length < 3 && !samples.includes(val)) {
        samples.push(val);
      }
      const detected = inferValueType(val);
      typeCounts.set(detected, (typeCounts.get(detected) || 0) + 1);
    }

    let dominantType = "string";
    if (typeCounts.size === 0) {
      dominantType = "null";
    } else if (typeCounts.size === 1) {
      dominantType = [...typeCounts.keys()][0];
    } else {
      const types = [...typeCounts.keys()];
      if (types.every((t) => t === "string" || t === "email" || t === "url")) {
        dominantType = "string";
      } else {
        dominantType = "mixed";
      }
    }

    return {
      name: col.label,
      key: col.key,
      type: dominantType,
      nullable: nullCount > 0,
      nonNullCount: rows.length - nullCount,
      sampleValues: samples,
    };
  });
}

export function parseSpreadsheetBuffer(buffer, filename = "workbook.xlsx") {
  if (!buffer || buffer.length === 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `File exceeds the ${Math.round(MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB limit for serverless uploads.`
    );
  }
  if (!isSupportedSpreadsheet(filename)) {
    throw new Error(
      "Unsupported file type. Please upload .xlsx, .xls, .csv, .tsv, or .ods files."
    );
  }

  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: true,
    cellNF: false,
    cellText: false,
  });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error("No sheets found in the uploaded file.");
  }

  const sheetNames = workbook.SheetNames.slice(0, MAX_SHEETS_PER_WORKBOOK);
  const usedSlugs = new Set();
  const parsedSheets = [];

  for (let sIdx = 0; sIdx < sheetNames.length; sIdx += 1) {
    const rawName = sheetNames[sIdx];
    const ws = workbook.Sheets[rawName];
    if (!ws) continue;

    const matrix = XLSX.utils.sheet_to_json(ws, {
      header: 1,
      defval: null,
      raw: true,
      blankrows: false,
    });

    if (!matrix || matrix.length === 0) {
      continue;
    }

    // Find first non-empty row as header
    let headerRowIndex = 0;
    while (
      headerRowIndex < matrix.length &&
      matrix[headerRowIndex].every((cell) => cell === null || String(cell).trim() === "")
    ) {
      headerRowIndex += 1;
    }

    if (headerRowIndex >= matrix.length) {
      continue;
    }

    const rawHeaders = matrix[headerRowIndex];
    const dataRows = matrix.slice(headerRowIndex + 1, headerRowIndex + 1 + MAX_ROWS_PER_SHEET);

    // Determine max column span across header and data rows
    let colCount = rawHeaders.length;
    for (let i = 0; i < Math.min(dataRows.length, 50); i += 1) {
      if (dataRows[i].length > colCount) {
        colCount = dataRows[i].length;
      }
    }

    const usedKeys = new Set(["_id"]);
    const columns = [];
    for (let c = 0; c < colCount; c += 1) {
      const label =
        rawHeaders[c] !== null && rawHeaders[c] !== undefined && String(rawHeaders[c]).trim() !== ""
          ? String(rawHeaders[c]).trim()
          : `Column ${c + 1}`;
      const key = sanitizeColumnKey(label, c, usedKeys);
      columns.push({ label, key, index: c });
    }

    const rows = [];
    let rowIdCounter = 1;
    for (const rawRow of dataRows) {
      const hasAnyValue = columns.some((col) => {
        const v = normalizeCellValue(rawRow[col.index]);
        return v !== null;
      });
      if (!hasAnyValue) continue;

      const rowObj = { _id: rowIdCounter };
      rowIdCounter += 1;
      for (const col of columns) {
        rowObj[col.key] = normalizeCellValue(rawRow[col.index]);
      }
      rows.push(rowObj);
    }

    const baseSlug = slugify(rawName, `sheet-${sIdx + 1}`);
    let slug = baseSlug;
    let slugCounter = 2;
    while (usedSlugs.has(slug)) {
      slug = `${baseSlug}-${slugCounter}`;
      slugCounter += 1;
    }
    usedSlugs.add(slug);

    const schema = inferSchema(columns, rows);

    parsedSheets.push({
      name: rawName,
      slug,
      rowCount: rows.length,
      columnCount: columns.length,
      columns,
      schema,
      rows,
    });
  }

  if (parsedSheets.length === 0) {
    throw new Error("The workbook contains no readable rows or tables.");
  }

  return parsedSheets;
}

export function rowsToCsv(columns, rows) {
  const keys = columns?.length
    ? columns.map((c) => c.key)
    : rows.length > 0
      ? Object.keys(rows[0]).filter((k) => k !== "_id")
      : [];

  const escapeCsv = (val) => {
    if (val === null || val === undefined) return "";
    const str = String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [keys.map(escapeCsv).join(",")];
  for (const row of rows) {
    lines.push(keys.map((k) => escapeCsv(row[k])).join(","));
  }
  return lines.join("\r\n");
}

export function sheetsToXlsxBuffer(sheets) {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const cleanRows = (sheet.rows || []).map((row) => {
      const copy = {};
      for (const [k, v] of Object.entries(row)) {
        if (k === "_id") continue;
        copy[k] = v;
      }
      return copy;
    });
    const ws = XLSX.utils.json_to_sheet(cleanRows);
    const safeName = String(sheet.name || sheet.slug || "Sheet").slice(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  }
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}

