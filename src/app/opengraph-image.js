import { ImageResponse } from "next/og";

export const alt = "xls2api — Free Excel to REST API Converter";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          backgroundColor: "#09090b",
          color: "#f4f4f5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "14px",
              backgroundColor: "rgba(16, 185, 129, 0.16)",
              border: "1px solid rgba(16, 185, 129, 0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#10b981",
              fontSize: "24px",
              fontWeight: 700,
            }}
          >
            {"{ }"}
          </div>
          <div style={{ display: "flex", alignItems: "center", fontSize: "34px", fontWeight: 700, letterSpacing: "-0.02em" }}>
            xls<span style={{ color: "#10b981" }}>2</span>api
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
            }}
          >
            Excel & CSV Sheets to Live REST APIs.
          </div>
          <div style={{ fontSize: "28px", color: "#a1a1aa", lineHeight: 1.4 }}>
            Filterable JSON endpoints, full CRUD, customer dashboard, or 24h zero-login temporary APIs.
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px", fontSize: "20px" }}>
          <div
            style={{
              padding: "10px 20px",
              borderRadius: "999px",
              backgroundColor: "rgba(16, 185, 129, 0.15)",
              border: "1px solid rgba(16, 185, 129, 0.4)",
              color: "#34d399",
              fontWeight: 600,
            }}
          >
            100% Free
          </div>
          <div
            style={{
              padding: "10px 20px",
              borderRadius: "999px",
              backgroundColor: "rgba(245, 158, 11, 0.15)",
              border: "1px solid rgba(245, 158, 11, 0.4)",
              color: "#fbbf24",
              fontWeight: 600,
            }}
          >
            24h Auto-Delete Temp API
          </div>
          <div
            style={{
              padding: "10px 20px",
              borderRadius: "999px",
              backgroundColor: "rgba(255, 255, 255, 0.08)",
              border: "1px solid rgba(255, 255, 255, 0.18)",
              color: "#e4e4e7",
              fontWeight: 600,
            }}
          >
            .xlsx · .xls · .csv · .ods
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
