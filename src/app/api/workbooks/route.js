import { NextResponse } from "next/server";
import { generateId, getSessionUser } from "@/lib/auth";
import {
  createWorkbookWithSheets,
  listLogsByOwner,
  listWorkbooksByOwner,
} from "@/lib/storage";
import { parseMultipartUpload } from "@/lib/uploadHelper";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [workbooks, logs] = await Promise.all([
    listWorkbooksByOwner(user.id),
    listLogsByOwner(user.id, 40),
  ]);

  return NextResponse.json({ workbooks, logs });
}

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const parsed = await parseMultipartUpload(request);
    const id = generateId("wb");

    const { workbook, sheets } = await createWorkbookWithSheets({
      id,
      ownerId: user.id,
      name: parsed.workbookName,
      originalFilename: parsed.originalFilename,
      fileSize: parsed.fileSize,
      mimeType: parsed.mimeType,
      isTemp: false,
      expiresAt: null,
      manageToken: null,
      tempApiKey: null,
      accessMode: parsed.accessMode,
      isPublic: parsed.isPublic,
      rawBuffer: parsed.buffer,
      sheets: parsed.sheets,
    });

    return NextResponse.json(
      {
        workbook: {
          ...workbook,
          sheets: sheets.map((s) => ({ ...s, rows: undefined })),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err.message || "Failed to upload workbook." },
      { status: 400 }
    );
  }
}

