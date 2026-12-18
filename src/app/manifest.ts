import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Getting our sh*t together",
    short_name: "Our sh*t",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f7f4",
    theme_color: "#168456",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
