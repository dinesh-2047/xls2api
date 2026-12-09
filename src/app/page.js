import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LandingClient } from "@/components/LandingClient";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <LandingClient />
      <Footer />
    </div>
  );
}
