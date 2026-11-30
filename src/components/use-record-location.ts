"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { localRecordPlaceholder, recordLocation } from "@/lib/routes";

export function useRecordLocation(id?: string) {
  const pathname = usePathname();
  const query = useSearchParams();
  if (!query || !pathname) return null;

  const pathId = recordLocation(pathname)?.id;
  const fallbackId = pathId !== "detail" && pathId !== localRecordPlaceholder ? pathId : "";
  const resolvedId = id && id !== localRecordPlaceholder ? id : (query.get("id") ?? fallbackId);
  return { id: resolvedId ?? "", query };
}
