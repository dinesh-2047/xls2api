import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DocsClient } from "@/components/DocsClient";

export const metadata = {
  title: "REST API Documentation — Query, Filter, CRUD & 24h Temp APIs",
  description:
    "Step-by-step xls2api documentation for converting Excel and CSV files into REST JSON endpoints, filtering rows, CRUD mutations, API keys, and 24-hour temporary APIs.",
  alternates: {
    canonical: "/docs",
  },
  openGraph: {
    title: "xls2api Documentation — Excel to REST API Reference",
    description:
      "Learn how to query, filter, sort, paginate, and mutate Excel spreadsheet REST APIs with code examples in JavaScript, React, Python, cURL, and Next.js.",
  },
};

export default function DocsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <DocsClient />
      <Footer />
    </div>
  );
}
