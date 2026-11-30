"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { toJstDateTime } from "@/lib/dates";
import { createSeed } from "@/lib/seed";
import { loadData, saveData, STORAGE_KEY } from "@/lib/storage";
import type { Dataset } from "@/lib/types";

type AppState = {
  data: Dataset | null;
  now: string | null;
  notice: string | null;
  commit: (next: Dataset) => boolean;
  reset: () => boolean;
  dismissNotice: () => void;
};

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Dataset | null>(null);
  const [now, setNow] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    function refreshData() {
      const current = new Date();
      setNow(toJstDateTime(current));

      try {
        const loaded = loadData(window.localStorage, current);
        setData(loaded.data);
        setNotice(loaded.notice);
      } catch {
        setData(createSeed(current));
        setNotice("ブラウザーの保存領域にアクセスできません。デモデータを表示しています。");
      }
    }

    function refreshTime() {
      setNow(toJstDateTime(new Date()));
    }

    function syncStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) refreshData();
    }

    const firstLoad = window.setTimeout(refreshData, 0);
    const tick = window.setInterval(refreshTime, 5000);

    window.addEventListener("focus", refreshTime);
    window.addEventListener("storage", syncStorage);
    return () => {
      window.clearTimeout(firstLoad);
      window.clearInterval(tick);
      window.removeEventListener("focus", refreshTime);
      window.removeEventListener("storage", syncStorage);
    };
  }, []);

  function commit(next: Dataset) {
    try {
      saveData(window.localStorage, next);
      setData(next);
      return true;
    } catch {
      setNotice("データを保存できませんでした。ブラウザーの保存設定と空き容量を確認してください。");
      return false;
    }
  }

  return (
    <AppContext.Provider
      value={{
        data,
        now,
        notice,
        commit,
        reset: () => commit(createSeed(new Date())),
        dismissNotice: () => setNotice(null),
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("AppProvider is required");
  return context;
}
