import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "KASH-SAVE Security Vault",
    short_name: "KASH-SAVE",
    description: "Lock your money away until the date you choose.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0a1428",
    theme_color: "#0b1220",
    categories: ["finance"],
    icons: [
      { src: "/logo/app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logo/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/logo/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "New vault", url: "/vault/new", icons: [{ src: "/logo/app-icon-192.png", sizes: "192x192" }] },
      { name: "Vault history", url: "/vault/history", icons: [{ src: "/logo/app-icon-192.png", sizes: "192x192" }] },
    ],
  };
}
