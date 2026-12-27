"use client";

import React, { useState } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Hero } from "@/components/sections/Hero";
import { Architecture } from "@/components/sections/Architecture";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { ProductModules } from "@/components/sections/ProductModules";
import { LiveDemo } from "@/components/sections/LiveDemo";
import { Coverage } from "@/components/sections/Coverage";
import { FinalCta } from "@/components/sections/FinalCta";
import { Footer } from "@/components/layout/Footer";
import { ContactSalesModal } from "@/components/interactive/ContactSalesModal";
import { SiteBackdrop } from "@/components/ui/atmosphere";

export function LandingShell() {
  const [isContactOpen, setIsContactOpen] = useState(false);

  return (
    <div className="min-h-screen text-[#050505] relative selection:bg-[#0a0a0a] selection:text-white font-sans">
      <SiteBackdrop />
      <Navbar />

      <main id="main-content">
        <section id="product">
          <Hero onOpenContact={() => setIsContactOpen(true)} />
        </section>

        <Architecture />
        <HowItWorks />
        <ProductModules />
        <Coverage />
        <LiveDemo />
        <FinalCta onOpenContact={() => setIsContactOpen(true)} />
      </main>

      <Footer />

      <ContactSalesModal
        isOpen={isContactOpen}
        onClose={() => setIsContactOpen(false)}
      />
    </div>
  );
}
