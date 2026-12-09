import { NextResponse, connection } from "next/server";
import { purgeExpiredWorkbooks } from "@/lib/storage";

export async function GET() {
  await connection();
  await purgeExpiredWorkbooks();
  return NextResponse.json({
    ok: true,
    service: "xls2api",
    timestamp: new Date().toISOString(),
  });
}
