import { handleOptions, handleSheetRow } from "@/lib/restHandler";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(request, { params }) {
  const { workbookId, sheetSlug, rowId } = await params;
  return handleSheetRow(request, workbookId, sheetSlug, rowId, { expectedTemp: false });
}

export async function PATCH(request, { params }) {
  const { workbookId, sheetSlug, rowId } = await params;
  return handleSheetRow(request, workbookId, sheetSlug, rowId, { expectedTemp: false });
}

export async function PUT(request, { params }) {
  const { workbookId, sheetSlug, rowId } = await params;
  return handleSheetRow(request, workbookId, sheetSlug, rowId, { expectedTemp: false });
}

export async function DELETE(request, { params }) {
  const { workbookId, sheetSlug, rowId } = await params;
  return handleSheetRow(request, workbookId, sheetSlug, rowId, { expectedTemp: false });
}

