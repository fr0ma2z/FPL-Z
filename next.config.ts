import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  async headers() { return [{ source: "/:path*", headers: [{ key: "x-content-type-options", value: "nosniff" }, { key: "referrer-policy", value: "no-referrer" }, { key: "x-frame-options", value: "DENY" }, { key: "x-robots-tag", value: "noindex" }] }]; },
};
export default config;
