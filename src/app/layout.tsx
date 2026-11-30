import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppProvider } from "@/components/app-context";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "社用車の予約・走行記録（くるまノート）",
  description: "車両の空きを調べて時間予約し、走行距離や給油を記録する小さな事業所向けの運行台帳。",
  appleWebApp: { capable: true, title: "くるまノート" },
};

export const viewport: Viewport = { themeColor: "#17372b" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
