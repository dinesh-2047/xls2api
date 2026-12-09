import { MAX_FILE_SIZE_BYTES, parseSpreadsheetBuffer } from "./excel.js";

export async function parseMultipartUpload(request) {
  const formData = await request.formData();
  const file = formData.get("file");

  if (!file || typeof file === "string") {
    throw new Error("Please attach a valid Excel or CSV file.");
  }

  if (typeof file.size === "number" && file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `File exceeds the ${Math.round(MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB upload limit.`
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const originalFilename = file.name || "workbook.xlsx";
  const mimeType = file.type || "application/octet-stream";

  const sheets = parseSpreadsheetBuffer(buffer, originalFilename);

  const rawName = String(formData.get("name") || "").trim();
  const workbookName =
    rawName || originalFilename.replace(/\.[^.]+$/, "") || "Untitled Workbook";

  const accessMode = formData.get("accessMode") === "crud" ? "crud" : "read";
  const isPublicRaw = formData.get("isPublic");
  const isPublic = isPublicRaw === null ? true : String(isPublicRaw) !== "false";

  return {
    buffer,
    originalFilename,
    mimeType,
    fileSize: buffer.length,
    workbookName,
    accessMode,
    isPublic,
    sheets,
  };
}

