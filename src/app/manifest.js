import { SEO_DEFAULTS } from "@/lib/seo";

export default function manifest() {
  return {
    name: SEO_DEFAULTS.title,
    short_name: SEO_DEFAULTS.siteName,
    description: SEO_DEFAULTS.description,
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#059669",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}

