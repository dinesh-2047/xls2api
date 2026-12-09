import fs from "fs/promises";
import path from "path";
import { neon } from "@neondatabase/serverless";
import { Redis } from "@upstash/redis";
import { v2 as cloudinary } from "cloudinary";

const TEMP_TTL_SECONDS = 24 * 60 * 60; // 24 hours
export const TEMP_TTL_MS = TEMP_TTL_SECONDS * 1000;

let pgInitPromise = null;

function getPostgresUrl() {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL ||
    null
  );
}

function getRedisConfig() {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    null;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    null;
  if (url && token) {
    return { url, token };
  }
  return null;
}

function hasCloudinaryConfig() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function getCloudinaryClient() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloudinary;
}

export function getStorageMode() {
  const cloudinaryActive = hasCloudinaryConfig();
  const fileSuffix = cloudinaryActive
    ? " + Cloudinary"
    : process.env.BLOB_READ_WRITE_TOKEN
      ? " + Vercel Blob"
      : "";

  if (getPostgresUrl()) {
    return {
      driver: "postgres",
      label: `PostgreSQL (Neon)${fileSuffix}`,
      isPersistent: true,
      hasBlobStore: cloudinaryActive || Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      hasCloudinary: cloudinaryActive,
    };
  }
  if (getRedisConfig()) {
    return {
      driver: "redis",
      label: `Upstash Redis${fileSuffix}`,
      isPersistent: true,
      hasBlobStore: cloudinaryActive || Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      hasCloudinary: cloudinaryActive,
    };
  }
  const onVercel = Boolean(process.env.VERCEL);
  return {
    driver: "local",
    label: (onVercel ? "Serverless /tmp (Ephemeral Demo)" : "Local Disk (.data/)") + fileSuffix,
    isPersistent: !onVercel,
    hasBlobStore: cloudinaryActive || Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    hasCloudinary: cloudinaryActive,
  };
}

function getLocalDataDir() {
  if (process.env.VERCEL) {
    return path.join("/tmp", ".xls2api-data");
  }
  return path.join(process.cwd(), ".data");
}

// ============================================================================
// Raw Uploaded File Storage (Cloudinary / Vercel Blob / DB / Redis / Local)
// ============================================================================

async function uploadBufferToCloudinary({ workbookId, safeName, buffer, isTemp }) {
  const client = getCloudinaryClient();
  const folder = isTemp ? "xls2api/temp" : "xls2api/workbooks";
  const publicId = `${workbookId}_${safeName}`;

  const result = await new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      {
        resource_type: "raw",
        folder,
        public_id: publicId,
        overwrite: true,
        use_filename: false,
      },
      (err, res) => {
        if (err) reject(err);
        else resolve(res);
      }
    );
    stream.end(buffer);
  });

  return {
    type: "cloudinary",
    ref: result.public_id,
    url: result.secure_url,
    filename: safeName,
  };
}

async function saveRawFile({ workbookId, filename, buffer, mimeType, isTemp }) {
  const safeName = String(filename || "workbook.xlsx").replace(/[^a-zA-Z0-9._-]/g, "_");

  if (hasCloudinaryConfig()) {
    try {
      return await uploadBufferToCloudinary({ workbookId, safeName, buffer, isTemp });
    } catch (err) {
      console.error("Cloudinary upload failed, falling back:", err?.message || err);
    }
  }

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const { put } = await import("@vercel/blob");
      const opts = {
        access: "public",
        addRandomSuffix: true,
        contentType: mimeType || "application/octet-stream",
        ...(isTemp ? { ttlDays: 1 } : {}),
      };
      const blob = await put(`xls2api/${workbookId}/${safeName}`, buffer, opts);
      return { type: "vercel-blob", ref: blob.url, filename: safeName };
    } catch {
      // Fallback to database/local storage if blob store access mode differs
    }
  }

  const mode = getStorageMode().driver;
  if (mode === "postgres") {
    const sql = await getPgSql();
    const base64Data = buffer.toString("base64");
    await sql`
      INSERT INTO xls2_blobs (workbook_id, filename, mime_type, data_base64, created_at)
      VALUES (${workbookId}, ${safeName}, ${mimeType || "application/octet-stream"}, ${base64Data}, ${Date.now()})
      ON CONFLICT (workbook_id) DO UPDATE
      SET filename = EXCLUDED.filename, mime_type = EXCLUDED.mime_type, data_base64 = EXCLUDED.data_base64
    `;
    return { type: "pg-blob", ref: workbookId, filename: safeName };
  }

  if (mode === "redis") {
    const redis = getRedisClient();
    const key = `xls2:blob:${workbookId}`;
    const payload = JSON.stringify({
      filename: safeName,
      mimeType: mimeType || "application/octet-stream",
      dataBase64: buffer.toString("base64"),
    });
    if (isTemp) {
      await redis.set(key, payload, { ex: TEMP_TTL_SECONDS });
    } else {
      await redis.set(key, payload);
    }
    return { type: "redis-blob", ref: key, filename: safeName };
  }

  // Local disk
  const dir = path.join(getLocalDataDir(), "uploads", workbookId);
  await fs.mkdir(dir, { recursive: true });
  const filePath = path.join(dir, safeName);
  await fs.writeFile(filePath, buffer);
  return { type: "local-file", ref: filePath, filename: safeName };
}

async function deleteRawFile(rawFileMeta) {
  if (!rawFileMeta || !rawFileMeta.type) return;

  try {
    if (rawFileMeta.type === "cloudinary" && hasCloudinaryConfig() && rawFileMeta.ref) {
      const client = getCloudinaryClient();
      await client.uploader.destroy(rawFileMeta.ref, {
        resource_type: "raw",
        invalidate: true,
      });
      return;
    }
    if (rawFileMeta.type === "vercel-blob" && process.env.BLOB_READ_WRITE_TOKEN && rawFileMeta.ref) {
      const { del } = await import("@vercel/blob");
      await del(rawFileMeta.ref);
      return;
    }
    if (rawFileMeta.type === "pg-blob" && rawFileMeta.ref) {
      const sql = await getPgSql();
      await sql`DELETE FROM xls2_blobs WHERE workbook_id = ${rawFileMeta.ref}`;
      return;
    }
    if (rawFileMeta.type === "redis-blob" && rawFileMeta.ref) {
      const redis = getRedisClient();
      await redis.del(rawFileMeta.ref);
      return;
    }
    if (rawFileMeta.type === "local-file" && rawFileMeta.ref) {
      await fs.rm(path.dirname(rawFileMeta.ref), { recursive: true, force: true });
    }
  } catch (err) {
    console.error("Failed to delete raw file:", err);
  }
}

export async function readRawFileBuffer(workbook) {
  const meta = workbook?.rawFileMeta;
  if (!meta) return null;

  if (meta.type === "cloudinary" && meta.url) {
    const res = await fetch(meta.url);
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return Buffer.from(arr);
  }
  if (meta.type === "vercel-blob" && meta.ref) {
    const res = await fetch(meta.ref);
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return Buffer.from(arr);
  }
  if (meta.type === "pg-blob" && meta.ref) {
    const sql = await getPgSql();
    const rows = await sql`SELECT data_base64 FROM xls2_blobs WHERE workbook_id = ${meta.ref} LIMIT 1`;
    if (!rows.length) return null;
    return Buffer.from(rows[0].data_base64, "base64");
  }
  if (meta.type === "redis-blob" && meta.ref) {
    const redis = getRedisClient();
    const raw = await redis.get(meta.ref);
    if (!raw) return null;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Buffer.from(parsed.dataBase64, "base64");
  }
  if (meta.type === "local-file" && meta.ref) {
    try {
      return await fs.readFile(meta.ref);
    } catch {
      return null;
    }
  }
  return null;
}

// ============================================================================
// Driver 1: PostgreSQL (@neondatabase/serverless)
// ============================================================================

async function getPgSql() {
  const url = getPostgresUrl();
  const sql = neon(url);

  if (!pgInitPromise) {
    pgInitPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS xls2_users (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          api_key TEXT UNIQUE NOT NULL,
          created_at BIGINT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS xls2_workbooks (
          id TEXT PRIMARY KEY,
          owner_id TEXT,
          name TEXT NOT NULL,
          original_filename TEXT NOT NULL,
          file_size BIGINT NOT NULL,
          mime_type TEXT NOT NULL,
          is_temp BOOLEAN NOT NULL DEFAULT FALSE,
          expires_at BIGINT,
          manage_token TEXT,
          temp_api_key TEXT,
          access_mode TEXT NOT NULL DEFAULT 'read',
          is_public BOOLEAN NOT NULL DEFAULT TRUE,
          sheet_count INT NOT NULL DEFAULT 0,
          total_rows INT NOT NULL DEFAULT 0,
          hit_count BIGINT NOT NULL DEFAULT 0,
          raw_file_meta JSONB,
          created_at BIGINT NOT NULL,
          updated_at BIGINT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS xls2_sheets (
          id TEXT PRIMARY KEY,
          workbook_id TEXT NOT NULL,
          name TEXT NOT NULL,
          slug TEXT NOT NULL,
          row_count INT NOT NULL DEFAULT 0,
          column_count INT NOT NULL DEFAULT 0,
          columns JSONB NOT NULL,
          schema_json JSONB NOT NULL,
          rows_json JSONB NOT NULL,
          UNIQUE (workbook_id, slug)
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS xls2_blobs (
          workbook_id TEXT PRIMARY KEY,
          filename TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          data_base64 TEXT NOT NULL,
          created_at BIGINT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS xls2_logs (
          id TEXT PRIMARY KEY,
          workbook_id TEXT NOT NULL,
          owner_id TEXT,
          sheet_slug TEXT NOT NULL,
          method TEXT NOT NULL,
          status INT NOT NULL,
          duration_ms INT NOT NULL,
          created_at BIGINT NOT NULL
        )
      `;
    })().catch((err) => {
      pgInitPromise = null;
      throw err;
    });
  }

  await pgInitPromise;
  return sql;
}

function mapPgWorkbook(row) {
  if (!row) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    originalFilename: row.original_filename,
    fileSize: Number(row.file_size),
    mimeType: row.mime_type,
    isTemp: Boolean(row.is_temp),
    expiresAt: row.expires_at ? Number(row.expires_at) : null,
    manageToken: row.manage_token,
    tempApiKey: row.temp_api_key,
    accessMode: row.access_mode,
    isPublic: Boolean(row.is_public),
    sheetCount: Number(row.sheet_count),
    totalRows: Number(row.total_rows),
    hitCount: Number(row.hit_count),
    rawFileMeta: row.raw_file_meta,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function mapPgSheet(row) {
  if (!row) return null;
  return {
    id: row.id,
    workbookId: row.workbook_id,
    name: row.name,
    slug: row.slug,
    rowCount: Number(row.row_count),
    columnCount: Number(row.column_count),
    columns: row.columns,
    schema: row.schema_json,
    rows: row.rows_json,
  };
}

// ============================================================================
// Driver 2: Upstash Redis
// ============================================================================

let redisInstance = null;

function getRedisClient() {
  if (!redisInstance) {
    const cfg = getRedisConfig();
    redisInstance = new Redis({ url: cfg.url, token: cfg.token });
  }
  return redisInstance;
}

// ============================================================================
// Driver 3: Local JSON File Store (dev / fallback)
// ============================================================================

let localWriteQueue = Promise.resolve();

async function readLocalStore() {
  const dir = getLocalDataDir();
  const dbPath = path.join(dir, "store.json");
  try {
    const raw = await fs.readFile(dbPath, "utf8");
    return JSON.parse(raw);
  } catch {
    return {
      users: {},
      workbooks: {},
      sheets: {}, // key: `${workbookId}:${slug}`
      logs: [],
    };
  }
}

async function withLocalStore(mutator) {
  const run = localWriteQueue.then(async () => {
    const dir = getLocalDataDir();
    await fs.mkdir(dir, { recursive: true });
    const dbPath = path.join(dir, "store.json");
    const store = await readLocalStore();
    const result = await mutator(store);
    await fs.writeFile(dbPath, JSON.stringify(store), "utf8");
    return result;
  });
  localWriteQueue = run.catch(() => {});
  return run;
}

// ============================================================================
// Public Unified Storage API
// ============================================================================

export async function createUser({ id, email, name, passwordHash, apiKey }) {
  const normalizedEmail = email.trim().toLowerCase();
  const now = Date.now();
  const user = {
    id,
    email: normalizedEmail,
    name: name.trim(),
    passwordHash,
    apiKey,
    createdAt: now,
  };

  const { driver } = getStorageMode();
  if (driver === "postgres") {
    const sql = await getPgSql();
    await sql`
      INSERT INTO xls2_users (id, email, name, password_hash, api_key, created_at)
      VALUES (${user.id}, ${user.email}, ${user.name}, ${user.passwordHash}, ${user.apiKey}, ${user.createdAt})
    `;
    return user;
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    const existing = await redis.get(`xls2:user:email:${normalizedEmail}`);
    if (existing) throw new Error("An account with this email already exists.");
    await redis.set(`xls2:user:${user.id}`, user);
    await redis.set(`xls2:user:email:${normalizedEmail}`, user.id);
    await redis.set(`xls2:user:apikey:${user.apiKey}`, user.id);
    return user;
  }

  return withLocalStore((store) => {
    const exists = Object.values(store.users).some((u) => u.email === normalizedEmail);
    if (exists) throw new Error("An account with this email already exists.");
    store.users[user.id] = user;
    return user;
  });
}

export async function getUserByEmail(email) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    const rows = await sql`SELECT * FROM xls2_users WHERE email = ${normalizedEmail} LIMIT 1`;
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id: r.id,
      email: r.email,
      name: r.name,
      passwordHash: r.password_hash,
      apiKey: r.api_key,
      createdAt: Number(r.created_at),
    };
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    const uid = await redis.get(`xls2:user:email:${normalizedEmail}`);
    if (!uid) return null;
    return await redis.get(`xls2:user:${uid}`);
  }

  const store = await readLocalStore();
  return Object.values(store.users).find((u) => u.email === normalizedEmail) || null;
}

export async function getUserById(id) {
  if (!id) return null;
  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    const rows = await sql`SELECT * FROM xls2_users WHERE id = ${id} LIMIT 1`;
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id: r.id,
      email: r.email,
      name: r.name,
      passwordHash: r.password_hash,
      apiKey: r.api_key,
      createdAt: Number(r.created_at),
    };
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    return await redis.get(`xls2:user:${id}`);
  }

  const store = await readLocalStore();
  return store.users[id] || null;
}

export async function getUserByApiKey(apiKey) {
  if (!apiKey) return null;
  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    const rows = await sql`SELECT * FROM xls2_users WHERE api_key = ${apiKey} LIMIT 1`;
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id: r.id,
      email: r.email,
      name: r.name,
      passwordHash: r.password_hash,
      apiKey: r.api_key,
      createdAt: Number(r.created_at),
    };
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    const uid = await redis.get(`xls2:user:apikey:${apiKey}`);
    if (!uid) return null;
    return await redis.get(`xls2:user:${uid}`);
  }

  const store = await readLocalStore();
  return Object.values(store.users).find((u) => u.apiKey === apiKey) || null;
}

export async function rotateUserApiKey(userId, newApiKey) {
  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    await sql`UPDATE xls2_users SET api_key = ${newApiKey} WHERE id = ${userId}`;
    return getUserById(userId);
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    const user = await redis.get(`xls2:user:${userId}`);
    if (!user) return null;
    if (user.apiKey) await redis.del(`xls2:user:apikey:${user.apiKey}`);
    user.apiKey = newApiKey;
    await redis.set(`xls2:user:${userId}`, user);
    await redis.set(`xls2:user:apikey:${newApiKey}`, userId);
    return user;
  }

  return withLocalStore((store) => {
    const user = store.users[userId];
    if (!user) return null;
    user.apiKey = newApiKey;
    return user;
  });
}

export async function createWorkbookWithSheets({
  id,
  ownerId = null,
  name,
  originalFilename,
  fileSize,
  mimeType,
  isTemp = false,
  expiresAt = null,
  manageToken = null,
  tempApiKey = null,
  accessMode = "read",
  isPublic = true,
  rawBuffer,
  sheets,
}) {
  const now = Date.now();
  const totalRows = sheets.reduce((sum, s) => sum + s.rowCount, 0);
  const rawFileMeta = rawBuffer
    ? await saveRawFile({ workbookId: id, filename: originalFilename, buffer: rawBuffer, mimeType, isTemp })
    : null;

  const workbook = {
    id,
    ownerId,
    name,
    originalFilename,
    fileSize,
    mimeType: mimeType || "application/octet-stream",
    isTemp,
    expiresAt,
    manageToken,
    tempApiKey,
    accessMode,
    isPublic,
    sheetCount: sheets.length,
    totalRows,
    hitCount: 0,
    rawFileMeta,
    createdAt: now,
    updatedAt: now,
  };

  const sheetRecords = sheets.map((s) => ({
    id: `${id}:${s.slug}`,
    workbookId: id,
    name: s.name,
    slug: s.slug,
    rowCount: s.rowCount,
    columnCount: s.columnCount,
    columns: s.columns,
    schema: s.schema,
    rows: s.rows,
  }));

  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    await sql`
      INSERT INTO xls2_workbooks (
        id, owner_id, name, original_filename, file_size, mime_type,
        is_temp, expires_at, manage_token, temp_api_key, access_mode, is_public,
        sheet_count, total_rows, hit_count, raw_file_meta, created_at, updated_at
      ) VALUES (
        ${workbook.id}, ${workbook.ownerId}, ${workbook.name}, ${workbook.originalFilename},
        ${workbook.fileSize}, ${workbook.mimeType}, ${workbook.isTemp}, ${workbook.expiresAt},
        ${workbook.manageToken}, ${workbook.tempApiKey}, ${workbook.accessMode}, ${workbook.isPublic},
        ${workbook.sheetCount}, ${workbook.totalRows}, 0, ${JSON.stringify(workbook.rawFileMeta)},
        ${workbook.createdAt}, ${workbook.updatedAt}
      )
    `;

    for (const sh of sheetRecords) {
      await sql`
        INSERT INTO xls2_sheets (
          id, workbook_id, name, slug, row_count, column_count, columns, schema_json, rows_json
        ) VALUES (
          ${sh.id}, ${sh.workbookId}, ${sh.name}, ${sh.slug}, ${sh.rowCount}, ${sh.columnCount},
          ${JSON.stringify(sh.columns)}, ${JSON.stringify(sh.schema)}, ${JSON.stringify(sh.rows)}
        )
      `;
    }
    return { workbook, sheets: sheetRecords };
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    const ttlOpt = isTemp ? { ex: TEMP_TTL_SECONDS } : undefined;
    await redis.set(`xls2:wb:${id}`, workbook, ttlOpt);
    await redis.set(
      `xls2:wb:sheet-slugs:${id}`,
      sheetRecords.map((s) => s.slug),
      ttlOpt
    );
    for (const sh of sheetRecords) {
      await redis.set(`xls2:sheet:${id}:${sh.slug}`, sh, ttlOpt);
    }
    if (ownerId) {
      await redis.sadd(`xls2:user:wbs:${ownerId}`, id);
    }
    if (isTemp && expiresAt) {
      await redis.zadd("xls2:temp:expiries", { score: expiresAt, member: id });
    }
    return { workbook, sheets: sheetRecords };
  }

  await withLocalStore((store) => {
    store.workbooks[id] = workbook;
    for (const sh of sheetRecords) {
      store.sheets[sh.id] = sh;
    }
  });

  return { workbook, sheets: sheetRecords };
}

export async function deleteWorkbookAndFile(workbookId) {
  const wb = await getWorkbookRaw(workbookId);
  if (wb?.rawFileMeta) {
    await deleteRawFile(wb.rawFileMeta);
  }

  const { driver } = getStorageMode();
  if (driver === "postgres") {
    const sql = await getPgSql();
    await sql`DELETE FROM xls2_blobs WHERE workbook_id = ${workbookId}`;
    await sql`DELETE FROM xls2_sheets WHERE workbook_id = ${workbookId}`;
    await sql`DELETE FROM xls2_logs WHERE workbook_id = ${workbookId}`;
    await sql`DELETE FROM xls2_workbooks WHERE id = ${workbookId}`;
    return true;
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    const slugs = (await redis.get(`xls2:wb:sheet-slugs:${workbookId}`)) || [];
    for (const slug of slugs) {
      await redis.del(`xls2:sheet:${workbookId}:${slug}`);
    }
    await redis.del(`xls2:wb:sheet-slugs:${workbookId}`);
    await redis.del(`xls2:wb:${workbookId}`);
    await redis.del(`xls2:blob:${workbookId}`);
    await redis.zrem("xls2:temp:expiries", workbookId);
    if (wb?.ownerId) {
      await redis.srem(`xls2:user:wbs:${wb.ownerId}`, workbookId);
    }
    return true;
  }

  await withLocalStore((store) => {
    delete store.workbooks[workbookId];
    for (const key of Object.keys(store.sheets)) {
      if (key.startsWith(`${workbookId}:`)) {
        delete store.sheets[key];
      }
    }
    store.logs = store.logs.filter((l) => l.workbookId !== workbookId);
  });
  return true;
}

async function getWorkbookRaw(workbookId) {
  if (!workbookId) return null;
  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    const rows = await sql`SELECT * FROM xls2_workbooks WHERE id = ${workbookId} LIMIT 1`;
    return rows.length ? mapPgWorkbook(rows[0]) : null;
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    return await redis.get(`xls2:wb:${workbookId}`);
  }

  const store = await readLocalStore();
  return store.workbooks[workbookId] || null;
}

export async function getWorkbook(workbookId) {
  const wb = await getWorkbookRaw(workbookId);
  if (!wb) return { workbook: null, expired: false };

  if (wb.isTemp && wb.expiresAt && Date.now() >= wb.expiresAt) {
    await deleteWorkbookAndFile(wb.id);
    return { workbook: null, expired: true };
  }
  return { workbook: wb, expired: false };
}

export async function getWorkbookSheets(workbookId, { includeRows = true } = {}) {
  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    const rows = includeRows
      ? await sql`SELECT * FROM xls2_sheets WHERE workbook_id = ${workbookId}`
      : await sql`SELECT id, workbook_id, name, slug, row_count, column_count, columns, schema_json FROM xls2_sheets WHERE workbook_id = ${workbookId}`;
    return rows.map((r) => ({
      id: r.id,
      workbookId: r.workbook_id,
      name: r.name,
      slug: r.slug,
      rowCount: Number(r.row_count),
      columnCount: Number(r.column_count),
      columns: r.columns,
      schema: r.schema_json,
      rows: includeRows ? r.rows_json : undefined,
    }));
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    const slugs = (await redis.get(`xls2:wb:sheet-slugs:${workbookId}`)) || [];
    const results = [];
    for (const slug of slugs) {
      const sh = await redis.get(`xls2:sheet:${workbookId}:${slug}`);
      if (sh) {
        results.push(includeRows ? sh : { ...sh, rows: undefined });
      }
    }
    return results;
  }

  const store = await readLocalStore();
  return Object.values(store.sheets)
    .filter((s) => s.workbookId === workbookId)
    .map((s) => (includeRows ? s : { ...s, rows: undefined }));
}

export async function getSheet(workbookId, sheetSlug) {
  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    const rows = await sql`
      SELECT * FROM xls2_sheets WHERE workbook_id = ${workbookId} AND slug = ${sheetSlug} LIMIT 1
    `;
    return rows.length ? mapPgSheet(rows[0]) : null;
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    return await redis.get(`xls2:sheet:${workbookId}:${sheetSlug}`);
  }

  const store = await readLocalStore();
  return store.sheets[`${workbookId}:${sheetSlug}`] || null;
}

export async function saveSheetRows(workbookId, sheetSlug, updatedRows, updatedSchema) {
  const now = Date.now();
  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    await sql`
      UPDATE xls2_sheets
      SET rows_json = ${JSON.stringify(updatedRows)},
          row_count = ${updatedRows.length},
          schema_json = ${JSON.stringify(updatedSchema)}
      WHERE workbook_id = ${workbookId} AND slug = ${sheetSlug}
    `;
    const allSheets = await getWorkbookSheets(workbookId, { includeRows: false });
    const totalRows = allSheets.reduce((sum, s) => sum + s.rowCount, 0);
    await sql`
      UPDATE xls2_workbooks
      SET total_rows = ${totalRows}, updated_at = ${now}
      WHERE id = ${workbookId}
    `;
    return;
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    const wb = await redis.get(`xls2:wb:${workbookId}`);
    const sh = await redis.get(`xls2:sheet:${workbookId}:${sheetSlug}`);
    if (!wb || !sh) return;

    sh.rows = updatedRows;
    sh.rowCount = updatedRows.length;
    sh.schema = updatedSchema;

    const remainingTtl =
      wb.isTemp && wb.expiresAt ? Math.max(60, Math.ceil((wb.expiresAt - now) / 1000)) : null;
    const ttlOpt = remainingTtl ? { ex: remainingTtl } : undefined;
    await redis.set(`xls2:sheet:${workbookId}:${sheetSlug}`, sh, ttlOpt);

    const allSheets = await getWorkbookSheets(workbookId, { includeRows: false });
    wb.totalRows = allSheets.reduce((sum, s) => sum + s.rowCount, 0);
    wb.updatedAt = now;
    await redis.set(`xls2:wb:${workbookId}`, wb, ttlOpt);
    return;
  }

  await withLocalStore((store) => {
    const sh = store.sheets[`${workbookId}:${sheetSlug}`];
    const wb = store.workbooks[workbookId];
    if (!sh || !wb) return;
    sh.rows = updatedRows;
    sh.rowCount = updatedRows.length;
    sh.schema = updatedSchema;
    const allSheets = Object.values(store.sheets).filter((s) => s.workbookId === workbookId);
    wb.totalRows = allSheets.reduce((sum, s) => sum + s.rowCount, 0);
    wb.updatedAt = now;
  });
}

export async function updateWorkbookSettings(workbookId, updates) {
  const now = Date.now();
  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    const current = await getWorkbookRaw(workbookId);
    if (!current) return null;
    const nextName = updates.name ?? current.name;
    const nextPublic = updates.isPublic ?? current.isPublic;
    const nextMode = updates.accessMode ?? current.accessMode;
    const nextOwner = updates.ownerId !== undefined ? updates.ownerId : current.ownerId;
    const nextTemp = updates.isTemp !== undefined ? updates.isTemp : current.isTemp;
    const nextExpires = updates.expiresAt !== undefined ? updates.expiresAt : current.expiresAt;

    await sql`
      UPDATE xls2_workbooks
      SET name = ${nextName},
          is_public = ${nextPublic},
          access_mode = ${nextMode},
          owner_id = ${nextOwner},
          is_temp = ${nextTemp},
          expires_at = ${nextExpires},
          updated_at = ${now}
      WHERE id = ${workbookId}
    `;
    return getWorkbookRaw(workbookId);
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    const wb = await redis.get(`xls2:wb:${workbookId}`);
    if (!wb) return null;

    const wasTemp = wb.isTemp;
    Object.assign(wb, updates, { updatedAt: now });

    // If claimed into permanent account, persist keys without TTL!
    if (wasTemp && wb.isTemp === false) {
      await redis.zrem("xls2:temp:expiries", workbookId);
      if (wb.ownerId) await redis.sadd(`xls2:user:wbs:${wb.ownerId}`, workbookId);
      await redis.set(`xls2:wb:${workbookId}`, wb);
      const slugs = (await redis.get(`xls2:wb:sheet-slugs:${workbookId}`)) || [];
      await redis.set(`xls2:wb:sheet-slugs:${workbookId}`, slugs);
      for (const slug of slugs) {
        const sh = await redis.get(`xls2:sheet:${workbookId}:${slug}`);
        if (sh) await redis.set(`xls2:sheet:${workbookId}:${slug}`, sh);
      }
      if (wb.rawFileMeta?.type === "redis-blob" && wb.rawFileMeta.ref) {
        const blobVal = await redis.get(wb.rawFileMeta.ref);
        if (blobVal) await redis.set(wb.rawFileMeta.ref, blobVal);
      }
    } else {
      const ttlOpt =
        wb.isTemp && wb.expiresAt
          ? { ex: Math.max(60, Math.ceil((wb.expiresAt - now) / 1000)) }
          : undefined;
      await redis.set(`xls2:wb:${workbookId}`, wb, ttlOpt);
    }
    return wb;
  }

  return withLocalStore((store) => {
    const wb = store.workbooks[workbookId];
    if (!wb) return null;
    Object.assign(wb, updates, { updatedAt: now });
    return wb;
  });
}

export async function listWorkbooksByOwner(ownerId) {
  await purgeExpiredWorkbooks();
  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    const rows = await sql`
      SELECT * FROM xls2_workbooks
      WHERE owner_id = ${ownerId} AND is_temp = FALSE
      ORDER BY created_at DESC
    `;
    const workbooks = rows.map(mapPgWorkbook);
    const enriched = [];
    for (const wb of workbooks) {
      const sheets = await getWorkbookSheets(wb.id, { includeRows: false });
      enriched.push({ ...wb, sheets });
    }
    return enriched;
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    const ids = (await redis.smembers(`xls2:user:wbs:${ownerId}`)) || [];
    const results = [];
    for (const id of ids) {
      const wb = await redis.get(`xls2:wb:${id}`);
      if (wb && !wb.isTemp) {
        const sheets = await getWorkbookSheets(wb.id, { includeRows: false });
        results.push({ ...wb, sheets });
      }
    }
    return results.sort((a, b) => b.createdAt - a.createdAt);
  }

  const store = await readLocalStore();
  const workbooks = Object.values(store.workbooks)
    .filter((w) => w.ownerId === ownerId && !w.isTemp)
    .sort((a, b) => b.createdAt - a.createdAt);

  return workbooks.map((wb) => ({
    ...wb,
    sheets: Object.values(store.sheets)
      .filter((s) => s.workbookId === wb.id)
      .map((s) => ({ ...s, rows: undefined })),
  }));
}

export async function recordApiHit({ workbookId, ownerId, sheetSlug, method, status, durationMs }) {
  const now = Date.now();
  const logEntry = {
    id: `log_${now}_${Math.random().toString(36).slice(2, 8)}`,
    workbookId,
    ownerId: ownerId || null,
    sheetSlug,
    method,
    status,
    durationMs,
    createdAt: now,
  };

  const { driver } = getStorageMode();

  try {
    if (driver === "postgres") {
      const sql = await getPgSql();
      await sql`UPDATE xls2_workbooks SET hit_count = hit_count + 1 WHERE id = ${workbookId}`;
      await sql`
        INSERT INTO xls2_logs (id, workbook_id, owner_id, sheet_slug, method, status, duration_ms, created_at)
        VALUES (${logEntry.id}, ${logEntry.workbookId}, ${logEntry.ownerId}, ${logEntry.sheetSlug}, ${logEntry.method}, ${logEntry.status}, ${logEntry.durationMs}, ${logEntry.createdAt})
      `;
      return;
    }

    if (driver === "redis") {
      const redis = getRedisClient();
      const wb = await redis.get(`xls2:wb:${workbookId}`);
      if (wb) {
        wb.hitCount = (wb.hitCount || 0) + 1;
        const ttlOpt =
          wb.isTemp && wb.expiresAt
            ? { ex: Math.max(60, Math.ceil((wb.expiresAt - now) / 1000)) }
            : undefined;
        await redis.set(`xls2:wb:${workbookId}`, wb, ttlOpt);
      }
      if (ownerId) {
        await redis.lpush(`xls2:user:logs:${ownerId}`, JSON.stringify(logEntry));
        await redis.ltrim(`xls2:user:logs:${ownerId}`, 0, 99);
      }
      return;
    }

    await withLocalStore((store) => {
      const wb = store.workbooks[workbookId];
      if (wb) {
        wb.hitCount = (wb.hitCount || 0) + 1;
      }
      store.logs.unshift(logEntry);
      if (store.logs.length > 500) {
        store.logs = store.logs.slice(0, 500);
      }
    });
  } catch (err) {
    console.error("Failed to record API hit:", err);
  }
}

export async function listLogsByOwner(ownerId, limit = 50) {
  const { driver } = getStorageMode();

  if (driver === "postgres") {
    const sql = await getPgSql();
    const rows = await sql`
      SELECT * FROM xls2_logs
      WHERE owner_id = ${ownerId}
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return rows.map((r) => ({
      id: r.id,
      workbookId: r.workbook_id,
      ownerId: r.owner_id,
      sheetSlug: r.sheet_slug,
      method: r.method,
      status: Number(r.status),
      durationMs: Number(r.duration_ms),
      createdAt: Number(r.created_at),
    }));
  }

  if (driver === "redis") {
    const redis = getRedisClient();
    const items = (await redis.lrange(`xls2:user:logs:${ownerId}`, 0, limit - 1)) || [];
    return items.map((item) => (typeof item === "string" ? JSON.parse(item) : item));
  }

  const store = await readLocalStore();
  return store.logs.filter((l) => l.ownerId === ownerId).slice(0, limit);
}

export async function purgeExpiredWorkbooks() {
  const now = Date.now();
  let deletedCount = 0;
  const { driver } = getStorageMode();

  try {
    if (driver === "postgres") {
      const sql = await getPgSql();
      const expired = await sql`
        SELECT id FROM xls2_workbooks
        WHERE is_temp = TRUE AND expires_at IS NOT NULL AND expires_at <= ${now}
      `;
      for (const row of expired) {
        await deleteWorkbookAndFile(row.id);
        deletedCount += 1;
      }
      return deletedCount;
    }

    if (driver === "redis") {
      const redis = getRedisClient();
      const expiredIds = (await redis.zrange("xls2:temp:expiries", 0, now, { byScore: true })) || [];
      for (const id of expiredIds) {
        await deleteWorkbookAndFile(id);
        deletedCount += 1;
      }
      return deletedCount;
    }

    const store = await readLocalStore();
    const expiredIds = Object.values(store.workbooks)
      .filter((wb) => wb.isTemp && wb.expiresAt && wb.expiresAt <= now)
      .map((wb) => wb.id);

    for (const id of expiredIds) {
      await deleteWorkbookAndFile(id);
      deletedCount += 1;
    }
    return deletedCount;
  } catch (err) {
    console.error("Failed to purge expired workbooks:", err);
    return deletedCount;
  }
}
