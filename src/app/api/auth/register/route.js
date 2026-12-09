import { NextResponse } from "next/server";
import {
  createSessionToken,
  generateApiKey,
  generateId,
  getSessionCookieOptions,
  hashPassword,
  sanitizeUser,
} from "@/lib/auth";
import { createUser, getUserByEmail } from "@/lib/storage";

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const name = String(body.name || "").trim();
    const password = String(body.password || "");

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (!name || name.length < 2) {
      return NextResponse.json({ error: "Name must be at least 2 characters." }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });
    }

    const existing = await getUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const user = await createUser({
      id: generateId("usr"),
      email,
      name,
      passwordHash: hashPassword(password),
      apiKey: generateApiKey(),
    });

    const token = createSessionToken(user.id);
    const response = NextResponse.json({ user: sanitizeUser(user) }, { status: 201 });
    response.cookies.set(getSessionCookieOptions(token));
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err.message || "Registration failed." },
      { status: 400 }
    );
  }
}

