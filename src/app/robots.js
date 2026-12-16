import { getSiteUrl } from "@/lib/seo";

export default function robots() {
  const baseUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/docs", "/register"],
        disallow: ["/api/", "/dashboard", "/temp/", "/login"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}

