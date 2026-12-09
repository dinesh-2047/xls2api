import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { DocsClient } from "@/components/DocsClient";

export default function DocsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <DocsClient />
      <Footer />
    </div>
  );
}
