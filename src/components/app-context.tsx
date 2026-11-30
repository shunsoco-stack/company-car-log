"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { toJstDateTime } from "@/lib/dates";
import { createSeed } from "@/lib/seed";
import { loadData, saveData, STORAGE_KEY } from "@/lib/storage";
import type { Dataset } from "@/lib/types";

type AppState = {
  data: Dataset | null;
  now: string | null;
  notice: string | null;
  unreadableContents: string | null;
  commit: (next: Dataset) => boolean;
  restore: (next: Dataset) => boolean;
  reset: () => boolean;
  dismissNotice: () => void;
};

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState<ReturnType<typeof loadData> | null>(null);
  const [fallback, setFallback] = useState<Dataset | null>(null);
  const currentLoad = useRef<ReturnType<typeof loadData> | null>(null);
  const [now, setNow] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    function refreshData() {
      const current = new Date();
      setNow(toJstDateTime(current));

      try {
        const loaded = loadData(window.localStorage, current);
        currentLoad.current = loaded;
        setLoaded(loaded);
        setFallback(null);
        setNotice(loaded.notice);
      } catch {
        currentLoad.current = null;
        setLoaded(null);
        setFallback(createSeed(current));
        setNotice(
          "ブラウザーの保存領域にアクセスできません。サイトデータの保存設定を確認してください。",
        );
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

  function commit(next: Dataset, replace = false) {
    if (!loaded || (loaded.readOnly && !replace)) {
      setNotice(
        loaded
          ? "保存データを保護しています。「バックアップ」画面で復元するか、デモデータに戻してください。"
          : "ブラウザーに保存できません。サイトデータの保存設定を確認して、ページを開き直してください。",
      );
      return false;
    }

    try {
      const storage = window.localStorage;
      if (currentLoad.current !== loaded || storage.getItem(STORAGE_KEY) !== loaded.serialized) {
        setNotice("保存データが更新されました。画面の内容を確認し、もう一度操作してください。");
        return false;
      }

      const updated = {
        data: next,
        notice: null,
        serialized: saveData(storage, next),
        readOnly: false,
      };
      currentLoad.current = updated;
      setLoaded(updated);
      setNotice(null);
      return true;
    } catch {
      setNotice("データを保存できませんでした。ブラウザーの保存設定と空き容量を確認してください。");
      return false;
    }
  }

  return (
    <AppContext.Provider
      value={{
        data: loaded?.data ?? fallback,
        now,
        notice,
        unreadableContents: loaded?.readOnly ? loaded.serialized : null,
        commit,
        restore: (next) => commit(next, true),
        reset: () => commit(createSeed(new Date()), true),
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
