import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "社用車の予約・走行記録（くるまノート）",
    short_name: "くるまノート",
    description:
      "車両の空きを調べて時間予約し、走行距離や給油を記録する小さな事業所向けの運行台帳。",
    start_url: "/",
    display: "standalone",
    lang: "ja",
    background_color: "#f6f8f6",
    theme_color: "#17372b",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
