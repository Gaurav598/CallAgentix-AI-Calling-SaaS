import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const viewport: Viewport = {
  themeColor: "#eef3f8",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "CallAgentix — AI voice agents for sales & support calls",
    template: "%s | CallAgentix",
  },
  description:
    "CallAgentix workspace for AI voice support and consented sales calls, with a clearly labeled scripted product demo.",
  applicationName: "CallAgentix",
  category: "Artificial intelligence",
  keywords: [
    "AI voice agents",
    "AI calling product website",
    "sales call demo",
    "customer support workflow",
    "scripted call demo",
    "CallAgentix",
  ],
  publisher: "CallAgentix",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: "CallAgentix — AI voice workspace for sales & support",
    description:
      "Multi-tenant AI calling workspace backed by PostgreSQL and Vapi, with consent guardrails, live prompt preview, and a scripted call demo.",
    url: "/",
    siteName: "CallAgentix",
    type: "website",
    locale: "en_IN",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "CallAgentix AI voice sales and support",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "CallAgentix — AI voice agents for sales & support",
    description:
      "Configure voice AI agents, run consented campaigns, and review outcomes with CallAgentix.",
    images: ["/opengraph-image"],
  },
  icons: {
    icon: "/icon.svg",
    apple: "/brand/callagentix-mark.svg",
  },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="font-sans antialiased selection:bg-[#0a0a0a] selection:text-white">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-black focus:px-4 focus:py-2 focus:text-sm focus:text-white"
        >
          Skip to main content
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  name: "CallAgentix",
                  url: siteUrl,
                  logo: `${siteUrl}/brand/callagentix-mark.svg`,
                  description:
                    "Multi-tenant AI voice-calling workspace for inbound support and consented outbound campaigns.",
                },
                {
                  "@type": "WebSite",
                  name: "CallAgentix",
                  url: siteUrl,
                  description:
                    "AI voice-calling workspace for sales and support with a scripted demonstration.",
                },
                {
                  "@type": "SoftwareApplication",
                  name: "CallAgentix",
                  applicationCategory: "BusinessApplication",
                  operatingSystem: "Web",
                  url: siteUrl,
                  description:
                    "Next.js, PostgreSQL, and Vapi workspace for configuring AI voice agents, managing consented campaigns, and reviewing call outcomes.",
                },
              ],
            }),
          }}
        />
        {children}
      </body>
    </html>
  );
}
