import { handleOptions, handleSheetCollection } from "@/lib/restHandler";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(request, { params }) {
  const { token, sheetSlug } = await params;
  return handleSheetCollection(request, token, sheetSlug, { expectedTemp: true });
}

export async function POST(request, { params }) {
  const { token, sheetSlug } = await params;
  return handleSheetCollection(request, token, sheetSlug, { expectedTemp: true });
}

