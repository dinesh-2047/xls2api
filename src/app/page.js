import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LandingClient } from "@/components/LandingClient";
import { SEO_DEFAULTS, getSiteUrl } from "@/lib/seo";

export const metadata = {
  title: SEO_DEFAULTS.title,
  description: SEO_DEFAULTS.description,
  alternates: {
    canonical: "/",
  },
};

export default function HomePage() {
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "xls2api",
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Web",
        url: siteUrl,
        description: SEO_DEFAULTS.description,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        featureList: [
          "Convert .xlsx, .xls, .csv, and .ods spreadsheets to REST JSON APIs",
          "No-login 24-hour temporary APIs with automatic file deletion",
          "Free permanent customer dashboard with API keys and request logs",
          "Filter, search, sort, paginate, and full CRUD endpoints",
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "How do I convert an Excel file into a REST API for free?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Upload any .xlsx, .xls, .csv, or .ods file on xls2api. Every sheet tab automatically becomes a live REST JSON endpoint with filtering, sorting, pagination, and optional CRUD support.",
            },
          },
          {
            "@type": "Question",
            name: "Can I create a temporary Excel API without signing in?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Choose the 24h Temporary mode on the home workbench to generate instant endpoints without an account. After 24 hours, both the uploaded Excel file and parsed data are permanently deleted.",
            },
          },
          {
            "@type": "Question",
            name: "Does xls2api support POST, PATCH, and DELETE operations?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. You can toggle any workbook between Read-Only (GET) and Full CRUD (GET, POST, PATCH, DELETE) and export updated sheets back to .xlsx or .csv.",
            },
          },
        ],
      },
    ],
  };

  return (
    <div className="flex min-h-screen flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar />
      <LandingClient />
      <Footer />
    </div>
  );
}
