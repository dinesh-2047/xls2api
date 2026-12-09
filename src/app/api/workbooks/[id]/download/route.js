import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { rowsToCsv, sheetsToXlsxBuffer } from "@/lib/excel";
import { getWorkbook, getWorkbookSheets, readRawFileBuffer } from "@/lib/storage";

export async function GET(request, { params }) {
  const { id } = await params;
  const { workbook, expired } = await getWorkbook(id);
  if (expired || !workbook) {
    return NextResponse.json({ error: "Workbook not found or expired." }, { status: 404 });
  }

  if (!workbook.isTemp) {
    const user = await getSessionUser();
    if (!user || workbook.ownerId !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else {
    const manageParam = request.nextUrl.searchParams.get("manage");
    if (!manageParam || manageParam !== workbook.manageToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const type = request.nextUrl.searchParams.get("type") || "xlsx";
  const safeBase = (workbook.name || "workbook").replace(/[^a-zA-Z0-9._-]/g, "_");

  if (type === "original") {
    const raw = await readRawFileBuffer(workbook);
    if (!raw) {
      return NextResponse.json({ error: "Original file not available." }, { status: 404 });
    }
    return new NextResponse(raw, {
      status: 200,
      headers: {
        "Content-Type": workbook.mimeType || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${workbook.originalFilename}"`,
      },
    });
  }

  const sheets = await getWorkbookSheets(workbook.id, { includeRows: true });

  if (type === "csv") {
    const sheetSlug = request.nextUrl.searchParams.get("sheet");
    const target = sheets.find((s) => s.slug === sheetSlug) || sheets[0];
    if (!target) {
      return NextResponse.json({ error: "Sheet not found." }, { status: 404 });
    }
    const csv = rowsToCsv(target.columns, target.rows || []);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${target.slug}.csv"`,
      },
    });
  }

  const xlsxBuf = sheetsToXlsxBuffer(sheets);
  return new NextResponse(xlsxBuf, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safeBase}.xlsx"`,
    },
  });
}

