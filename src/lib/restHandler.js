import { NextResponse } from "next/server";
import { inferSchema } from "./excel.js";
import { authenticateApiRequest } from "./auth.js";
import { CORS_HEADERS, findRowInSheet, querySheetRows } from "./queryEngine.js";
import {
  getSheet,
  getWorkbook,
  getWorkbookSheets,
  recordApiHit,
  saveSheetRows,
} from "./storage.js";

function jsonWithCors(data, status = 200, extraHeaders = {}) {
  return NextResponse.json(data, {
    status,
    headers: {
      ...CORS_HEADERS,
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function buildTempHeaders(workbook) {
  if (!workbook.isTemp || !workbook.expiresAt) return {};
  const remainingSec = Math.max(0, Math.floor((workbook.expiresAt - Date.now()) / 1000));
  return {
    "X-Temp-API": "true",
    "X-Expires-At": new Date(workbook.expiresAt).toISOString(),
    "X-TTL-Remaining-Seconds": String(remainingSec),
  };
}

function validateWorkbookScope(workbook, expectedTemp) {
  if (expectedTemp && !workbook.isTemp) {
    return jsonWithCors(
      { error: "Not Found", message: "Temporary API not found." },
      404
    );
  }
  if (!expectedTemp && workbook.isTemp) {
    return jsonWithCors(
      { error: "Not Found", message: "Workbook API not found." },
      404
    );
  }
  return null;
}

function expiredResponse() {
  return jsonWithCors(
    {
      error: "Expired",
      code: "TEMP_API_EXPIRED",
      message:
        "This 24-hour temporary API has expired. The uploaded Excel file and all parsed endpoint data have been permanently deleted from the backend.",
    },
    410
  );
}

export function handleOptions() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function handleWorkbookIndex(request, workbookId, { expectedTemp }) {
  const { workbook, expired } = await getWorkbook(workbookId);
  if (expired) return expiredResponse();
  if (!workbook) {
    return jsonWithCors({ error: "Not Found", message: "API endpoint not found." }, 404);
  }

  const scopeError = validateWorkbookScope(workbook, expectedTemp);
  if (scopeError) return scopeError;

  const auth = await authenticateApiRequest(request, workbook);
  if (!auth.authorized) {
    return jsonWithCors(
      {
        error: "Unauthorized",
        message: "Valid API key required via Authorization: Bearer <key> or x-api-key header.",
      },
      401
    );
  }

  const sheets = await getWorkbookSheets(workbook.id, { includeRows: false });
  const prefix = expectedTemp ? `/api/v1/t/${workbook.id}` : `/api/v1/w/${workbook.id}`;

  return jsonWithCors(
    {
      id: workbook.id,
      name: workbook.name,
      filename: workbook.originalFilename,
      isTemp: workbook.isTemp,
      expiresAt: workbook.expiresAt ? new Date(workbook.expiresAt).toISOString() : null,
      accessMode: workbook.accessMode,
      isPublic: workbook.isPublic,
      totalRows: workbook.totalRows,
      endpoints: sheets.map((s) => ({
        sheet: s.name,
        slug: s.slug,
        url: `${prefix}/${s.slug}`,
        rowCount: s.rowCount,
        columnCount: s.columnCount,
        methods: workbook.accessMode === "crud" ? ["GET", "POST", "PATCH", "DELETE"] : ["GET"],
        schema: s.schema,
      })),
    },
    200,
    buildTempHeaders(workbook)
  );
}

export async function handleSheetCollection(request, workbookId, sheetSlug, { expectedTemp }) {
  const startedAt = Date.now();
  const method = request.method.toUpperCase();

  const { workbook, expired } = await getWorkbook(workbookId);
  if (expired) return expiredResponse();
  if (!workbook) {
    return jsonWithCors({ error: "Not Found", message: "Workbook API not found." }, 404);
  }

  const scopeError = validateWorkbookScope(workbook, expectedTemp);
  if (scopeError) return scopeError;

  const auth = await authenticateApiRequest(request, workbook);
  if (!auth.authorized) {
    await recordApiHit({
      workbookId: workbook.id,
      ownerId: workbook.ownerId,
      sheetSlug,
      method,
      status: 401,
      durationMs: Date.now() - startedAt,
    });
    return jsonWithCors(
      {
        error: "Unauthorized",
        message: "Valid API key required via Authorization: Bearer <key> or x-api-key header.",
      },
      401
    );
  }

  const sheet = await getSheet(workbook.id, sheetSlug);
  if (!sheet) {
    return jsonWithCors(
      { error: "Not Found", message: `Sheet "${sheetSlug}" does not exist in this workbook.` },
      404,
      buildTempHeaders(workbook)
    );
  }

  const extraHeaders = buildTempHeaders(workbook);

  if (method === "GET") {
    const result = querySheetRows(sheet, request.nextUrl.searchParams);
    await recordApiHit({
      workbookId: workbook.id,
      ownerId: workbook.ownerId,
      sheetSlug,
      method: "GET",
      status: 200,
      durationMs: Date.now() - startedAt,
    });

    if (result.format === "csv") {
      return new NextResponse(result.csv, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          ...extraHeaders,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${sheet.slug}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return jsonWithCors(result.body, 200, extraHeaders);
  }

  if (method === "POST") {
    if (workbook.accessMode !== "crud") {
      return jsonWithCors(
        {
          error: "Forbidden",
          message: "This endpoint is Read-Only (GET). Enable Full REST CRUD in settings to allow writes.",
        },
        403,
        extraHeaders
      );
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return jsonWithCors({ error: "Bad Request", message: "Invalid JSON request body." }, 400, extraHeaders);
    }

    const items = Array.isArray(payload) ? payload : [payload];
    if (items.length === 0 || items.some((item) => !item || typeof item !== "object" || Array.isArray(item))) {
      return jsonWithCors(
        { error: "Bad Request", message: "Body must be a JSON object or array of objects." },
        400,
        extraHeaders
      );
    }

    const existingRows = Array.isArray(sheet.rows) ? [...sheet.rows] : [];
    let maxId = existingRows.reduce((m, r) => (typeof r._id === "number" && r._id > m ? r._id : m), 0);

    const colKeys = (sheet.columns || []).map((c) => c.key);
    const created = items.map((rawItem) => {
      maxId += 1;
      const newRow = { _id: maxId };
      for (const k of colKeys) {
        newRow[k] = Object.prototype.hasOwnProperty.call(rawItem, k) ? rawItem[k] : null;
      }
      // Also preserve extra safe keys if provided
      for (const [k, v] of Object.entries(rawItem)) {
        if (k === "_id" || k === "__proto__" || k === "constructor" || k === "prototype") continue;
        if (!Object.prototype.hasOwnProperty.call(newRow, k)) {
          newRow[k] = v;
        }
      }
      return newRow;
    });

    const updatedRows = [...existingRows, ...created];
    const updatedSchema = inferSchema(sheet.columns || [], updatedRows);
    await saveSheetRows(workbook.id, sheet.slug, updatedRows, updatedSchema);

    await recordApiHit({
      workbookId: workbook.id,
      ownerId: workbook.ownerId,
      sheetSlug,
      method: "POST",
      status: 201,
      durationMs: Date.now() - startedAt,
    });

    return jsonWithCors(
      {
        message: `Inserted ${created.length} row(s).`,
        created: Array.isArray(payload) ? created : created[0],
        totalRows: updatedRows.length,
      },
      201,
      extraHeaders
    );
  }

  return jsonWithCors({ error: "Method Not Allowed" }, 405, extraHeaders);
}

export async function handleSheetRow(request, workbookId, sheetSlug, rowId, { expectedTemp }) {
  const startedAt = Date.now();
  const method = request.method.toUpperCase();

  const { workbook, expired } = await getWorkbook(workbookId);
  if (expired) return expiredResponse();
  if (!workbook) {
    return jsonWithCors({ error: "Not Found", message: "Workbook API not found." }, 404);
  }

  const scopeError = validateWorkbookScope(workbook, expectedTemp);
  if (scopeError) return scopeError;

  const auth = await authenticateApiRequest(request, workbook);
  if (!auth.authorized) {
    return jsonWithCors(
      {
        error: "Unauthorized",
        message: "Valid API key required via Authorization: Bearer <key> or x-api-key header.",
      },
      401
    );
  }

  const extraHeaders = buildTempHeaders(workbook);
  const sheet = await getSheet(workbook.id, sheetSlug);
  if (!sheet) {
    return jsonWithCors({ error: "Not Found", message: `Sheet "${sheetSlug}" not found.` }, 404, extraHeaders);
  }

  const { index, row } = findRowInSheet(sheet, rowId);
  if (index === -1 || !row) {
    return jsonWithCors(
      { error: "Not Found", message: `Row "${rowId}" not found in sheet "${sheetSlug}".` },
      404,
      extraHeaders
    );
  }

  if (method === "GET") {
    await recordApiHit({
      workbookId: workbook.id,
      ownerId: workbook.ownerId,
      sheetSlug,
      method: "GET",
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return jsonWithCors({ data: row }, 200, extraHeaders);
  }

  if (workbook.accessMode !== "crud") {
    return jsonWithCors(
      {
        error: "Forbidden",
        message: "This endpoint is Read-Only (GET). Enable Full REST CRUD in settings to modify rows.",
      },
      403,
      extraHeaders
    );
  }

  if (method === "PATCH" || method === "PUT") {
    let payload;
    try {
      payload = await request.json();
    } catch {
      return jsonWithCors({ error: "Bad Request", message: "Invalid JSON request body." }, 400, extraHeaders);
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return jsonWithCors({ error: "Bad Request", message: "Body must be a JSON object." }, 400, extraHeaders);
    }

    const updatedRow = { ...row };
    for (const [k, v] of Object.entries(payload)) {
      if (k === "_id" || k === "__proto__" || k === "constructor" || k === "prototype") continue;
      updatedRow[k] = v;
    }

    const updatedRows = [...(sheet.rows || [])];
    updatedRows[index] = updatedRow;
    const updatedSchema = inferSchema(sheet.columns || [], updatedRows);
    await saveSheetRows(workbook.id, sheet.slug, updatedRows, updatedSchema);

    await recordApiHit({
      workbookId: workbook.id,
      ownerId: workbook.ownerId,
      sheetSlug,
      method,
      status: 200,
      durationMs: Date.now() - startedAt,
    });

    return jsonWithCors({ message: "Row updated.", data: updatedRow }, 200, extraHeaders);
  }

  if (method === "DELETE") {
    const updatedRows = [...(sheet.rows || [])];
    const [deleted] = updatedRows.splice(index, 1);
    const updatedSchema = inferSchema(sheet.columns || [], updatedRows);
    await saveSheetRows(workbook.id, sheet.slug, updatedRows, updatedSchema);

    await recordApiHit({
      workbookId: workbook.id,
      ownerId: workbook.ownerId,
      sheetSlug,
      method: "DELETE",
      status: 200,
      durationMs: Date.now() - startedAt,
    });

    return jsonWithCors(
      { message: "Row deleted.", deleted, totalRows: updatedRows.length },
      200,
      extraHeaders
    );
  }

  return jsonWithCors({ error: "Method Not Allowed" }, 405, extraHeaders);
}

