import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  deleteWorkbookAndFile,
  getWorkbook,
  getWorkbookSheets,
  updateWorkbookSettings,
} from "@/lib/storage";

async function authorizeOwner(id) {
  const user = await getSessionUser();
  if (!user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const { workbook } = await getWorkbook(id);
  if (!workbook || workbook.ownerId !== user.id) {
    return { error: NextResponse.json({ error: "Workbook not found." }, { status: 404 }) };
  }
  return { user, workbook };
}

export async function GET(_request, { params }) {
  const { id } = await params;
  const auth = await authorizeOwner(id);
  if (auth.error) return auth.error;

  const sheets = await getWorkbookSheets(auth.workbook.id, { includeRows: true });
  return NextResponse.json({
    workbook: auth.workbook,
    sheets,
  });
}

export async function PATCH(request, { params }) {
  const { id } = await params;
  const auth = await authorizeOwner(id);
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  const updates = {};
  if (typeof body.name === "string" && body.name.trim()) {
    updates.name = body.name.trim();
  }
  if (typeof body.isPublic === "boolean") {
    updates.isPublic = body.isPublic;
  }
  if (body.accessMode === "read" || body.accessMode === "crud") {
    updates.accessMode = body.accessMode;
  }

  const updated = await updateWorkbookSettings(auth.workbook.id, updates);
  return NextResponse.json({ workbook: updated });
}

export async function DELETE(_request, { params }) {
  const { id } = await params;
  const auth = await authorizeOwner(id);
  if (auth.error) return auth.error;

  await deleteWorkbookAndFile(auth.workbook.id);
  return NextResponse.json({
    ok: true,
    message: "Workbook, uploaded file, and all API endpoints deleted.",
  });
}

