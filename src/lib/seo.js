export function getSiteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

export const SEO_DEFAULTS = {
  siteName: "xls2api",
  title: "xls2api — Free Excel to REST API Converter (.xlsx, .xls, .csv)",
  description:
    "Convert Excel (.xlsx, .xls, .ods) and CSV spreadsheets into live, filterable REST JSON APIs in seconds. Free customer dashboard or zero-login 24-hour self-destructing temporary APIs.",
  keywords: [
    "excel to api",
    "convert excel to rest api",
    "xlsx to json api",
    "csv to rest api",
    "spreadsheet to api free",
    "excel to json endpoint",
    "temporary json api",
    "24 hour temporary api",
    "excel rest api generator",
    "xls2api",
  ],
};

