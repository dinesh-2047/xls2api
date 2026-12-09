import { handleOptions, handleWorkbookIndex } from "@/lib/restHandler";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(request, { params }) {
  const { token } = await params;
  return handleWorkbookIndex(request, token, { expectedTemp: true });
}

