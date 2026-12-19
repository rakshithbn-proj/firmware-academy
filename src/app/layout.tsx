import type { Metadata, Viewport } from "next";
import { ServiceWorkerRegistration } from "@/components/sw-register";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Firmware Academy", template: "%s · Firmware Academy" },
  description: "Private AI-powered firmware engineering academy.",
  applicationName: "Firmware Academy",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Firmware", statusBarStyle: "black-translucent" },
  icons: {
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f14" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
