import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import ServiceWorker from "@/components/ServiceWorker";
import "./globals.css";

export const metadata: Metadata = {
  title: "KASH-SAVE Security Vault",
  description: "Lock your money away until the date you choose.",
  applicationName: "KASH-SAVE",
  appleWebApp: { capable: true, title: "KASH-SAVE", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/logo/favicon.svg", type: "image/svg+xml" }, { url: "/logo/app-icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/logo/apple-touch-icon-180.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1220",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // lets the app paint under the notch; safe-area padding keeps content clear
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
