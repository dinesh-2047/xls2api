import { NextResponse } from "next/server";
import { generateApiKey, getSessionUser, sanitizeUser } from "@/lib/auth";
import { rotateUserApiKey } from "@/lib/storage";

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({ user });
}

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  if (body.action === "rotate_key") {
    const updated = await rotateUserApiKey(user.id, generateApiKey());
    return NextResponse.json({ user: sanitizeUser(updated) });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
