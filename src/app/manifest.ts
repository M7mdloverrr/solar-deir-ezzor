import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SOLAR DEIR EZZOR – الطاقة والكهرباء",
    short_name: "SOLAR DEIR EZZOR",
    description: "طاقة لمستقبل أفضل – ألواح شمسية، بطاريات، إنفرترات ومواد كهربائية في دير الزور",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "any",
    dir: "rtl",
    lang: "ar",
    background_color: "#0b2d5b",
    theme_color: "#0b2d5b",
    categories: ["shopping", "business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
