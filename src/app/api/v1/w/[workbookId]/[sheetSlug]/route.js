import { handleOptions, handleSheetCollection } from "@/lib/restHandler";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(request, { params }) {
  const { workbookId, sheetSlug } = await params;
  return handleSheetCollection(request, workbookId, sheetSlug, { expectedTemp: false });
}

export async function POST(request, { params }) {
  const { workbookId, sheetSlug } = await params;
  return handleSheetCollection(request, workbookId, sheetSlug, { expectedTemp: false });
}

