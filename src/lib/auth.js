import crypto from "crypto";
import { cookies } from "next/headers";
import { getUserById, getUserByApiKey } from "./storage.js";

const SESSION_COOKIE_NAME = "xls2api_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

function getAuthSecret() {
  if (process.env.AUTH_SECRET) {
    return process.env.AUTH_SECRET;
  }
  const seed =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    "xls2api-local-dev-secret-key";
  return crypto.createHash("sha256").update(`xls2api:${seed}`).digest("hex");
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateApiKey() {
  return `xls2_live_${crypto.randomBytes(18).toString("hex")}`;
}

export function generateId(prefix = "") {
  const raw = crypto.randomBytes(8).toString("hex");
  return prefix ? `${prefix}_${raw}` : raw;
}

export function generateToken(bytes = 16) {
  return crypto.randomBytes(bytes).toString("hex");
}

function signPayload(payloadBase64) {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(payloadBase64)
    .digest("base64url");
}

export function createSessionToken(userId) {
  const payload = {
    uid: userId,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = signPayload(encoded);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getSessionUser() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = verifySessionToken(token);
    if (!payload) return null;
    const user = await getUserById(payload.uid);
    if (!user) return null;
    return sanitizeUser(user);
  } catch {
    return null;
  }
}

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    apiKey: user.apiKey,
    createdAt: user.createdAt,
  };
}

export function getSessionCookieOptions(token) {
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}

export function getClearSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  };
}

export function extractApiKeyFromRequest(request) {
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  const headerKey = request.headers.get("x-api-key");
  if (headerKey) return headerKey.trim();
  try {
    const url = new URL(request.url);
    const queryKey = url.searchParams.get("api_key");
    if (queryKey) return queryKey.trim();
  } catch {
    // ignore invalid URL
  }
  return null;
}

export async function authenticateApiRequest(request, workbook) {
  if (workbook.isPublic) {
    return { authorized: true, via: "public" };
  }
  const providedKey = extractApiKeyFromRequest(request);
  if (providedKey) {
    if (workbook.isTemp && workbook.tempApiKey && providedKey === workbook.tempApiKey) {
      return { authorized: true, via: "temp-api-key" };
    }
    if (workbook.ownerId) {
      const owner = await getUserByApiKey(providedKey);
      if (owner && owner.id === workbook.ownerId) {
        return { authorized: true, via: "user-api-key" };
      }
    }
  }
  // Allow authenticated dashboard owner in browser
  const sessionUser = await getSessionUser();
  if (sessionUser && workbook.ownerId && sessionUser.id === workbook.ownerId) {
    return { authorized: true, via: "session" };
  }
  return { authorized: false, via: null };
}

