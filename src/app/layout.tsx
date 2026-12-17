import type { Metadata, Viewport } from "next";
import { Archivo, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { JsonLd } from "@/components/seo/JsonLd";
import { organizationLd, websiteLd, SITE } from "@/lib/seo";
import { MediaLightbox } from "@/ui/lightbox";
import { MediaSkeleton } from "@/ui/MediaSkeleton";
import { RouteProgress } from "@/ui/RouteProgress";
import { TooltipProvider } from "@/ui/overlays";
import { THEME_BOOT_SCRIPT } from "@/ui/theme";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" });
/** Display face: Archivo on its wide axis, used heavy for headlines. */
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin", "latin-ext"], axes: ["wdth"], display: "swap" });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#09090b" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE.domain),
  title: { default: SITE.title, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.name }],
  creator: SITE.name,
  publisher: SITE.name,
  formatDetection: { email: false, address: false, telephone: false },
  openGraph: { type: "website", locale: "en_US", url: SITE.domain, siteName: SITE.name, title: SITE.title, description: SITE.description },
  twitter: { card: "summary_large_image", site: SITE.twitter, creator: SITE.twitter },
  icons: { icon: [{ url: "/vidy.svg", type: "image/svg+xml" }], apple: "/vidy.svg", shortcut: "/vidy.svg" },
  manifest: "/manifest.json",
  // No canonical here: every page sets its own. A root canonical would be
  // inherited by every page that forgets one and point it at the homepage.
  alternates: { types: { "text/plain": [{ url: "/llms.txt", title: "LLMs.txt" }] } },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} ${archivo.variable} dark`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <RouteProgress />
        <JsonLd id="root-org" data={organizationLd()} />
        <JsonLd id="root-website" data={websiteLd()} />
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
        <MediaLightbox />
        <MediaSkeleton />
      </body>
    </html>
  );
}
