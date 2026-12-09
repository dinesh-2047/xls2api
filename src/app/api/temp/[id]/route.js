import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  deleteWorkbookAndFile,
  getWorkbook,
  getWorkbookSheets,
  updateWorkbookSettings,
} from "@/lib/storage";

export async function GET(request, { params }) {
  const { id } = await params;
  const { workbook, expired } = await getWorkbook(id);

  if (expired) {
    return NextResponse.json(
      {
        error: "Expired",
        code: "TEMP_API_EXPIRED",
        message:
          "This 24-hour temporary API has expired and its Excel file and data were permanently deleted from the backend.",
      },
      { status: 410 }
    );
  }

  if (!workbook || !workbook.isTemp) {
    return NextResponse.json({ error: "Temporary API not found." }, { status: 404 });
  }

  const manageParam =
    request.headers.get("x-manage-token") || request.nextUrl.searchParams.get("manage");
  const canManage = Boolean(manageParam && workbook.manageToken && manageParam === workbook.manageToken);

  const sheets = await getWorkbookSheets(workbook.id, { includeRows: true });

  return NextResponse.json({
    workbook: {
      id: workbook.id,
      name: workbook.name,
      originalFilename: workbook.originalFilename,
      fileSize: workbook.fileSize,
      isTemp: true,
      expiresAt: workbook.expiresAt,
      accessMode: workbook.accessMode,
      isPublic: workbook.isPublic,
      tempApiKey: canManage ? workbook.tempApiKey : null,
      sheetCount: workbook.sheetCount,
      totalRows: workbook.totalRows,
      hitCount: workbook.hitCount,
      createdAt: workbook.createdAt,
      canManage,
    },
    sheets: sheets.map((s) => ({
      name: s.name,
      slug: s.slug,
      url: `/api/v1/t/${workbook.id}/${s.slug}`,
      rowCount: s.rowCount,
      columnCount: s.columnCount,
      columns: s.columns,
      schema: s.schema,
      rows: (s.rows || []).slice(0, 100),
    })),
  });
}

export async function DELETE(request, { params }) {
  const { id } = await params;
  const { workbook, expired } = await getWorkbook(id);

  if (expired) {
    return NextResponse.json({ ok: true, alreadyExpired: true });
  }
  if (!workbook || !workbook.isTemp) {
    return NextResponse.json({ error: "Temporary API not found." }, { status: 404 });
  }

  const manageParam =
    request.headers.get("x-manage-token") || request.nextUrl.searchParams.get("manage");
  if (!manageParam || manageParam !== workbook.manageToken) {
    return NextResponse.json(
      { error: "Valid management token required to delete this temporary API early." },
      { status: 403 }
    );
  }

  await deleteWorkbookAndFile(workbook.id);
  return NextResponse.json({
    ok: true,
    message: "Temporary API, uploaded Excel file, and all sheet data permanently deleted.",
  });
}

export async function POST(request, { params }) {
  const { id } = await params;
  const { workbook, expired } = await getWorkbook(id);

  if (expired) {
    return NextResponse.json(
      { error: "This temporary API has already expired and been deleted." },
      { status: 410 }
    );
  }
  if (!workbook || !workbook.isTemp) {
    return NextResponse.json({ error: "Temporary API not found." }, { status: 404 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to claim this temporary API into your permanent dashboard." },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const manageParam =
    request.headers.get("x-manage-token") || body.manageToken;

  if (!manageParam || manageParam !== workbook.manageToken) {
    return NextResponse.json(
      { error: "Invalid management token for claiming this temporary API." },
      { status: 403 }
    );
  }

  const updated = await updateWorkbookSettings(workbook.id, {
    ownerId: user.id,
    isTemp: false,
    expiresAt: null,
    tempApiKey: null,
  });

  return NextResponse.json({
    ok: true,
    workbook: updated,
    message: "Temporary API claimed into your permanent dashboard!",
  });
}

