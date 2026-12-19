import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BlindDeck — LeetCode Pattern Deck",
    short_name: "BlindDeck",
    description:
      "Flexible weekly LeetCode practice covering all NeetCode 150 patterns blindly without repeats.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0d10",
    theme_color: "#0b0d10",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
