import { getSiteUrl } from "@/lib/seo";

export default function sitemap() {
  const baseUrl = getSiteUrl();
  const lastModified = "2026-12-17T00:00:00.000Z";

  return [
    {
      url: `${baseUrl}/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/docs`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/register`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];
}

