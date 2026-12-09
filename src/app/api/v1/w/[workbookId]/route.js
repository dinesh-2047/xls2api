import { handleOptions, handleWorkbookIndex } from "@/lib/restHandler";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(request, { params }) {
  const { workbookId } = await params;
  return handleWorkbookIndex(request, workbookId, { expectedTemp: false });
}

