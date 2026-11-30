type RecordKind = "vehicles" | "reservations" | "trips";

export const localRecordPlaceholder = "local-record";

export function staticRecordParams() {
  return [{ id: localRecordPlaceholder }];
}

export function recordPath(kind: RecordKind, id: string, query: Record<string, string> = {}) {
  const parameters = new URLSearchParams(query);
  const useShell =
    process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" ||
    id === "detail" ||
    id === localRecordPlaceholder ||
    (kind === "reservations" && id === "new");

  if (useShell) parameters.set("id", id);

  const path = `/${kind}/${useShell ? "detail" : encodeURIComponent(id)}`;
  const search = parameters.toString();

  return search ? `${path}?${search}` : path;
}

export function recordLocation(pathname: string) {
  const match = /^\/(vehicles|reservations|trips)\/([^/]+)\/?$/.exec(pathname);
  if (!match) return null;

  try {
    return { kind: match[1] as RecordKind, id: decodeURIComponent(match[2]) };
  } catch {
    return null;
  }
}
