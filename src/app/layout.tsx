import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "FPL Z", description: "Should you make the transfer, wait for team news, or save it?", appleWebApp: { capable: true, title: "FPL Z", statusBarStyle: "default" }, formatDetection: { telephone: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#fefffa" };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
