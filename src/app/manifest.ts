import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { id: "/", name: "FPL Z", short_name: "FPL Z", description: "Transfer, captain and bench suggestions for your Fantasy Premier League team.", start_url: "/", scope: "/", display: "standalone", background_color: "#fefffa", theme_color: "#404147",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
}
