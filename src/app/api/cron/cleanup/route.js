import { NextResponse, connection } from "next/server";
import { purgeExpiredWorkbooks } from "@/lib/storage";

export async function GET(request) {
  await connection();
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const deletedCount = await purgeExpiredWorkbooks();
  return NextResponse.json({
    ok: true,
    deletedExpiredTempWorkbooks: deletedCount,
    ranAt: new Date().toISOString(),
  });
}
