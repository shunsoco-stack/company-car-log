import Link from "next/link";
import type { ReactNode } from "react";

const icons = {
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18M8 15h2m4 0h2" />
    </>
  ),
  car: (
    <>
      <path d="m5 11 1.5-4.1A3 3 0 0 1 9.3 5h5.4a3 3 0 0 1 2.8 1.9L19 11M5 17v2m14-2v2M3 13l2-2h14l2 2v4H3zM7 14h.5m9 0h.5" />
    </>
  ),
  chart: <path d="M4 4v16h16M8 15v-3m5 3V9m5 6V6" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  alert: (
    <>
      <path d="m10.3 4.6-7.6 13a1.6 1.6 0 0 0 1.4 2.4h15.8a1.6 1.6 0 0 0 1.4-2.4l-7.6-13a2 2 0 0 0-3.4 0ZM12 9v4m0 3v.1" />
    </>
  ),
  "arrow-left": <path d="m11 6-6 6 6 6m-6-6h14" />,
  "arrow-right": <path d="m13 6 6 6-6 6m6-6H5" />,
  "chevron-left": <path d="m15 6-6 6 6 6" />,
  "chevron-right": <path d="m9 6 6 6-6 6" />,
  download: <path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4" />,
  upload: <path d="M12 15V3m-4 4 4-4 4 4M5 16v4h14v-4" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5m0-8v.1" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  copy: (
    <>
      <rect x="8" y="8" width="11" height="12" rx="2" />
      <path d="M15 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2" />
    </>
  ),
  fuel: (
    <path d="M4 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M2 20h13M4 11h9m0 3h2a1 1 0 0 1 1 1v2a2 2 0 0 0 4 0v-6l-3-3" />
  ),
  gauge: <path d="M4 17a9 9 0 1 1 16 0H4Zm8-2 4-4" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  note: <path d="M7 3h7l4 4v14H6V3h1Zm7 0v5h4M9 12h6m-6 4h6" />,
  edit: <path d="m14 6 4 4M4 20l4-1 12-12-3-3L5 16l-1 4Z" />,
};

export function Icon({
  name,
  size = 20,
  className,
}: {
  name: keyof typeof icons;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  );
}

export function PageHeading({
  title,
  description,
  eyebrow,
  action,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action && <div className="page-action">{action}</div>}
    </header>
  );
}

export function Panel({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section className={`panel ${className}`} id={id}>
      {children}
    </section>
  );
}

export function Badge({
  children,
  tone = "gray",
}: {
  children: ReactNode;
  tone?: "green" | "amber" | "gray" | "blue" | "red";
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty-state">{children}</div>;
}

export function Loading() {
  return (
    <div className="loading-state" role="status">
      データを読み込んでいます…
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className="back-link" href={href}>
      <Icon name="arrow-left" size={17} />
      {children}
    </Link>
  );
}
