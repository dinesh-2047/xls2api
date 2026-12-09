import { handleOptions, handleSheetRow } from "@/lib/restHandler";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(request, { params }) {
  const { token, sheetSlug, rowId } = await params;
  return handleSheetRow(request, token, sheetSlug, rowId, { expectedTemp: true });
}

export async function PATCH(request, { params }) {
  const { token, sheetSlug, rowId } = await params;
  return handleSheetRow(request, token, sheetSlug, rowId, { expectedTemp: true });
}

export async function PUT(request, { params }) {
  const { token, sheetSlug, rowId } = await params;
  return handleSheetRow(request, token, sheetSlug, rowId, { expectedTemp: true });
}

export async function DELETE(request, { params }) {
  const { token, sheetSlug, rowId } = await params;
  return handleSheetRow(request, token, sheetSlug, rowId, { expectedTemp: true });
}

