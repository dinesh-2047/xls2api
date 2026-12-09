import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  sanitizeUser,
  verifyPassword,
} from "@/lib/auth";
import { getUserByEmail } from "@/lib/storage";

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const user = await getUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const token = createSessionToken(user.id);
    const response = NextResponse.json({ user: sanitizeUser(user) }, { status: 200 });
    response.cookies.set(getSessionCookieOptions(token));
    return response;
  } catch (err) {
    return NextResponse.json({ error: err.message || "Login failed." }, { status: 400 });
  }
}

