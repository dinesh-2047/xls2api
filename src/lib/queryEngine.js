import { rowsToCsv } from "./excel.js";

const RESERVED_QUERY_PARAMS = new Set([
  "limit",
  "offset",
  "page",
  "per_page",
  "sort",
  "order",
  "search",
  "q",
  "fields",
  "format",
  "raw",
  "api_key",
  "where",
]);

function compareValues(a, b, order = "asc") {
  const dir = order === "desc" ? -1 : 1;
  if (a === null || a === undefined) return 1 * dir;
  if (b === null || b === undefined) return -1 * dir;

  if (typeof a === "number" && typeof b === "number") {
    return (a - b) * dir;
  }

  const numA = Number(a);
  const numB = Number(b);
  if (
    typeof a !== "boolean" &&
    typeof b !== "boolean" &&
    a !== "" &&
    b !== "" &&
    !Number.isNaN(numA) &&
    !Number.isNaN(numB)
  ) {
    return (numA - numB) * dir;
  }

  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" }) * dir;
}

function matchesCondition(cellVal, rawFilter) {
  const filterStr = String(rawFilter);
  if (filterStr.startsWith("contains:")) {
    const needle = filterStr.slice(9).toLowerCase();
    return cellVal !== null && cellVal !== undefined && String(cellVal).toLowerCase().includes(needle);
  }
  if (filterStr.startsWith("gt:")) {
    const threshold = Number(filterStr.slice(3));
    return cellVal !== null && Number(cellVal) > threshold;
  }
  if (filterStr.startsWith("gte:")) {
    const threshold = Number(filterStr.slice(4));
    return cellVal !== null && Number(cellVal) >= threshold;
  }
  if (filterStr.startsWith("lt:")) {
    const threshold = Number(filterStr.slice(3));
    return cellVal !== null && Number(cellVal) < threshold;
  }
  if (filterStr.startsWith("lte:")) {
    const threshold = Number(filterStr.slice(4));
    return cellVal !== null && Number(cellVal) <= threshold;
  }
  if (filterStr.startsWith("neq:")) {
    return String(cellVal ?? "").toLowerCase() !== filterStr.slice(4).toLowerCase();
  }
  if (filterStr === "null") {
    return cellVal === null || cellVal === undefined;
  }
  return String(cellVal ?? "").toLowerCase() === filterStr.toLowerCase();
}

export function querySheetRows(sheet, searchParams) {
  const allRows = Array.isArray(sheet.rows) ? sheet.rows : [];
  let filtered = allRows;

  // Collect filters from ?filter[col]=val and direct ?col=val
  const filters = [];
  for (const [key, value] of searchParams.entries()) {
    if (key.startsWith("filter[") && key.endsWith("]")) {
      const col = key.slice(7, -1);
      if (col) filters.push({ col, value });
    } else if (key === "where") {
      // ?where=col:op:val or col:val
      const parts = value.split(":");
      if (parts.length >= 2) {
        const col = parts[0];
        const val = parts.slice(1).join(":");
        filters.push({ col, value: val });
      }
    } else if (!RESERVED_QUERY_PARAMS.has(key)) {
      filters.push({ col: key, value });
    }
  }

  if (filters.length > 0) {
    filtered = filtered.filter((row) =>
      filters.every(({ col, value }) => matchesCondition(row[col], value))
    );
  }

  // Full-text search
  const searchQuery = (searchParams.get("search") || searchParams.get("q") || "").trim().toLowerCase();
  if (searchQuery) {
    filtered = filtered.filter((row) =>
      Object.entries(row).some(([k, val]) => {
        if (k === "_id" || val === null || val === undefined) return false;
        return String(val).toLowerCase().includes(searchQuery);
      })
    );
  }

  // Sorting
  const sortField = searchParams.get("sort");
  const sortOrder = (searchParams.get("order") || "asc").toLowerCase() === "desc" ? "desc" : "asc";
  if (sortField) {
    filtered = [...filtered].sort((a, b) => compareValues(a[sortField], b[sortField], sortOrder));
  }

  const totalFiltered = filtered.length;

  // Pagination: support both limit/offset and page/per_page
  const pageParam = searchParams.get("page");
  const perPageParam = searchParams.get("per_page");
  let limit = Number.parseInt(searchParams.get("limit") || "", 10);
  let offset = Number.parseInt(searchParams.get("offset") || "", 10);

  if (pageParam !== null) {
    const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);
    const perPage = Math.min(1000, Math.max(1, Number.parseInt(perPageParam || "50", 10) || 50));
    limit = perPage;
    offset = (page - 1) * perPage;
  } else {
    limit = Number.isNaN(limit) ? 100 : Math.min(1000, Math.max(1, limit));
    offset = Number.isNaN(offset) ? 0 : Math.max(0, offset);
  }

  let paged = filtered.slice(offset, offset + limit);

  // Field projection
  const fieldsParam = searchParams.get("fields");
  if (fieldsParam) {
    const requestedFields = fieldsParam
      .split(",")
      .map((f) => f.trim())
      .filter(Boolean);
    if (requestedFields.length > 0) {
      paged = paged.map((row) => {
        const projected = { _id: row._id };
        for (const field of requestedFields) {
          if (field !== "_id" && Object.prototype.hasOwnProperty.call(row, field)) {
            projected[field] = row[field];
          }
        }
        return projected;
      });
    }
  }

  const format = (searchParams.get("format") || "json").toLowerCase();
  const rawMode = searchParams.get("raw") === "true";

  if (format === "csv") {
    return {
      format: "csv",
      csv: rowsToCsv(sheet.columns, paged),
      total: totalFiltered,
    };
  }

  if (rawMode) {
    return {
      format: "json",
      body: paged,
      total: totalFiltered,
    };
  }

  return {
    format: "json",
    total: totalFiltered,
    body: {
      sheet: sheet.name,
      slug: sheet.slug,
      meta: {
        totalRows: allRows.length,
        filteredRows: totalFiltered,
        returnedRows: paged.length,
        limit,
        offset,
        hasMore: offset + paged.length < totalFiltered,
      },
      columns: sheet.schema || sheet.columns,
      data: paged,
    },
  };
}

export function findRowInSheet(sheet, rowIdentifier) {
  const rows = sheet.rows || [];
  const target = String(rowIdentifier);
  const index = rows.findIndex(
    (r) => String(r._id) === target || (r.id !== undefined && r.id !== null && String(r.id) === target)
  );
  return { index, row: index >= 0 ? rows[index] : null };
}

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
  "Access-Control-Max-Age": "86400",
};

