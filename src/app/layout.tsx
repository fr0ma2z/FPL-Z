import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "FPL Z", description: "Know your best move before every deadline: transfer, captain and lineup for your Fantasy Premier League team.", appleWebApp: { capable: true, title: "FPL Z", statusBarStyle: "black-translucent" }, formatDetection: { telephone: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#448051" };
/** Lets the two looks be compared on a phone: add ?look=palette to the address. It goes once one of them is chosen. */
const LOOK = `if(new URLSearchParams(location.search).get("look")==="palette"){document.documentElement.dataset.look="palette";document.querySelector('meta[name="theme-color"]')?.setAttribute("content","#404147")}`;
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en" suppressHydrationWarning><body><script dangerouslySetInnerHTML={{ __html: LOOK }} />{children}</body></html>; }
