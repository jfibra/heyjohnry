import type { MetadataRoute } from "next";
import { siteConfig } from "@/data/siteConfig";

/** Web app manifest, served at /manifest.webmanifest. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HeyJohnry — Johnry Fibra",
    short_name: "HeyJohnry",
    description: siteConfig.description,
    start_url: "/",
    display: "standalone",
    theme_color: "#0D0D0D",
    background_color: "#0D0D0D",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
