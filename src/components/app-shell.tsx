"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useApp } from "./app-context";
import { Icon, Loading } from "./ui";

const destinations = [
  { href: "/", label: "予約表", icon: "calendar" },
  { href: "/vehicles", label: "車両", icon: "car" },
  { href: "/stats", label: "集計", icon: "chart" },
  { href: "/backup", label: "バックアップ", icon: "download" },
  { href: "/about", label: "デモについて", icon: "info" },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/reservations/");
  if (href === "/vehicles" && pathname.startsWith("/trips/")) return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [menuOnRoute, setMenuOnRoute] = useState<string | null>(null);
  const { notice, dismissNotice } = useApp();
  const menuOpen = menuOnRoute === pathname;

  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 0);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    return () => window.clearTimeout(timer);
  }, []);

  function navLinks(items: typeof destinations | (typeof destinations)[number][]) {
    return items.map(({ href, label, icon }) => (
      <Link
        key={href}
        className="nav-link"
        href={href}
        onClick={() => setMenuOnRoute(null)}
        aria-current={mounted && isActive(pathname, href) ? "page" : undefined}
      >
        <Icon name={icon} size={20} />
        <span>{label}</span>
      </Link>
    ));
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        本文へ移動
      </a>
      <aside className="sidebar" aria-label="メインメニュー">
        <Link href="/" className="brand">
          <span className="brand-mark">
            <Icon name="car" size={24} />
          </span>
          <span>
            くるまノート<small>社用車の予約・走行記録</small>
          </span>
        </Link>
        <nav className="side-menu" aria-label="主要画面">
          {navLinks(destinations.slice(0, 3))}
        </nav>
        <nav className="side-menu side-utilities" aria-label="データと情報">
          {navLinks(destinations.slice(3))}
        </nav>
        <div className="sidebar-footer">
          <p>
            <span className="site-dot" />
            （架空）青葉設備
          </p>
          <small>デモ用の架空データです</small>
        </div>
      </aside>
      <header className="mobile-header">
        <Link href="/" className="brand">
          <span className="brand-mark">
            <Icon name="car" size={20} />
          </span>
          くるまノート
        </Link>
        <span className="demo-label">デモ</span>
      </header>
      <main className="app-main" id="main">
        {notice && (
          <div className="notice notice-warning app-notice" role="status">
            <span>
              <Icon name="alert" size={19} />
              {notice}
            </span>
            <button
              type="button"
              className="icon-button"
              aria-label="お知らせを閉じる"
              onClick={dismissNotice}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        )}
        <Suspense fallback={<Loading />}>{children}</Suspense>
      </main>
      {menuOpen && (
        <nav id="mobile-more" className="mobile-more" aria-label="データと情報">
          {navLinks(destinations.slice(3))}
        </nav>
      )}
      <nav className="tab-bar" aria-label="主要画面">
        {navLinks(destinations.slice(0, 3))}
        <button
          type="button"
          className="nav-link"
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? "mobile-more" : undefined}
          onClick={() => setMenuOnRoute(menuOpen ? null : pathname)}
        >
          <Icon name="more" size={20} />
          <span>その他</span>
        </button>
      </nav>
    </div>
  );
}
