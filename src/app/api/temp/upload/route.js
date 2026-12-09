import { NextResponse } from "next/server";
import { generateApiKey, generateToken } from "@/lib/auth";
import {
  TEMP_TTL_MS,
  createWorkbookWithSheets,
  purgeExpiredWorkbooks,
} from "@/lib/storage";
import { parseMultipartUpload } from "@/lib/uploadHelper";

export async function POST(request) {
  try {
    await purgeExpiredWorkbooks();

    const parsed = await parseMultipartUpload(request);
    const id = `tmp_${generateToken(10)}`;
    const manageToken = generateToken(18);
    const tempApiKey = parsed.isPublic ? null : generateApiKey();
    const expiresAt = Date.now() + TEMP_TTL_MS;

    const { workbook, sheets } = await createWorkbookWithSheets({
      id,
      ownerId: null,
      name: parsed.workbookName,
      originalFilename: parsed.originalFilename,
      fileSize: parsed.fileSize,
      mimeType: parsed.mimeType,
      isTemp: true,
      expiresAt,
      manageToken,
      tempApiKey,
      accessMode: parsed.accessMode,
      isPublic: parsed.isPublic,
      rawBuffer: parsed.buffer,
      sheets: parsed.sheets,
    });

    return NextResponse.json(
      {
        workbook: {
          id: workbook.id,
          name: workbook.name,
          originalFilename: workbook.originalFilename,
          fileSize: workbook.fileSize,
          isTemp: true,
          expiresAt: workbook.expiresAt,
          accessMode: workbook.accessMode,
          isPublic: workbook.isPublic,
          tempApiKey: workbook.tempApiKey,
          sheetCount: workbook.sheetCount,
          totalRows: workbook.totalRows,
          createdAt: workbook.createdAt,
        },
        manageToken,
        endpoints: sheets.map((s) => ({
          name: s.name,
          slug: s.slug,
          rowCount: s.rowCount,
          columnCount: s.columnCount,
          url: `/api/v1/t/${workbook.id}/${s.slug}`,
          schema: s.schema,
          previewRows: (s.rows || []).slice(0, 5),
        })),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err.message || "Failed to process Excel file." },
      { status: 400 }
    );
  }
}

