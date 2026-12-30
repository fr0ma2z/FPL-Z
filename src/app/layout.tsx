import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "FPL Z", description: "Know your best move before every deadline: transfer, captain and lineup for your Fantasy Premier League team.", appleWebApp: { capable: true, title: "FPL Z", statusBarStyle: "black-translucent" }, formatDetection: { telephone: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#404147" };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en" data-look="palette"><body>{children}</body></html>; }
