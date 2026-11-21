import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Luma Booth | Online Photobooth",
  description: "Buat photo strip seru langsung dari browser.",
  applicationName: "Luma Booth",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Luma Booth", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#151816",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        {children}
        <footer className="site-credit" lang="en">created by Ibra</footer>
      </body>
    </html>
  );
}
