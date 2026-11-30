"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useApp } from "@/components/app-context";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Icon, Loading, PageHeading, Panel } from "@/components/ui";
import { parseBackup, stringifyBackup } from "@/lib/storage";
import type { Dataset } from "@/lib/types";
import { downloadFile } from "./download-file";

export function BackupScreen() {
  const { data, now, restore, reset, unreadableContents } = useApp();
  const [pending, setPending] = useState<{ data: Dataset; filename: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [reading, setReading] = useState(false);
  const readingFile = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  if (!data || !now) return <Loading />;

  async function readBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || readingFile.current) return;
    readingFile.current = true;
    setPending(null);
    setConfirmReset(false);
    setMessage(null);
    setReading(true);
    try {
      const contents = await file.text().catch(() => {
        throw new Error(
          "ファイルを読み込めませんでした。書き出した JSON ファイルを選び直してください。",
        );
      });
      setPending({ data: parseBackup(contents), filename: file.name });
    } catch (error) {
      setMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "バックアップを確認できませんでした。",
      });
    } finally {
      readingFile.current = false;
      setReading(false);
    }
  }

  function restoreBackup() {
    if (!pending || !restore(pending.data)) return false;
    setPending(null);
    setMessage({ tone: "success", text: "バックアップを復元しました。" });
    return true;
  }

  function restoreDemo() {
    if (!reset()) return false;
    setConfirmReset(false);
    setMessage({ tone: "success", text: "デモデータに戻しました。" });
    return true;
  }

  return (
    <div className="stack">
      <PageHeading
        title="バックアップ"
        description="このブラウザーに保存した車両・予約・走行記録を管理します。"
      />
      {message && (
        <p
          className={`notice notice-${message.tone}`}
          role={message.tone === "error" ? "alert" : "status"}
        >
          {message.text}
        </p>
      )}
      {unreadableContents !== null && (
        <Panel className="stack utility-panel">
          <h2>読み込めなかった保存データ</h2>
          <p>ブラウザーに残っている元のデータをファイルに保存できます。</p>
          <div>
            <button
              className="button button-secondary"
              type="button"
              onClick={() =>
                downloadFile(
                  unreadableContents,
                  "company-car-log-recovery.json",
                  "application/json;charset=utf-8",
                )
              }
            >
              元のデータをダウンロード
            </button>
          </div>
        </Panel>
      )}
      <Panel className="stack utility-panel">
        <div className="section-heading">
          <div>
            <h2>
              <Icon name="download" />
              データを書き出す
            </h2>
            <p className="muted">
              {unreadableContents === null
                ? "車両、予約、走行記録を1つの JSON ファイルとして保存します。"
                : "現在のデモデータを JSON ファイルとして保存します。"}
            </p>
          </div>
        </div>
        <dl className="detail-grid backup-counts">
          <div>
            <dt>車両</dt>
            <dd className="numeric">{data.vehicles.length} 台</dd>
          </div>
          <div>
            <dt>予約</dt>
            <dd className="numeric">{data.reservations.length} 件</dd>
          </div>
          <div>
            <dt>走行記録</dt>
            <dd className="numeric">{data.trips.length} 件</dd>
          </div>
        </dl>
        <div>
          <button
            className="button button-primary"
            type="button"
            onClick={() =>
              downloadFile(
                stringifyBackup(data),
                `company-car-log-${now.slice(0, 10)}.json`,
                "application/json;charset=utf-8",
              )
            }
          >
            <Icon name="download" size={18} />
            JSON をダウンロード
          </button>
        </div>
      </Panel>
      <Panel className="stack utility-panel">
        <div className="section-heading">
          <div>
            <h2>
              <Icon name="upload" />
              バックアップを復元する
            </h2>
            <p className="muted">書き出した JSON ファイルを選び、内容を確認して復元します。</p>
          </div>
        </div>
        <label className="button button-secondary file-picker">
          <input
            ref={fileInput}
            className="visually-hidden"
            type="file"
            accept=".json,application/json"
            disabled={reading}
            onChange={readBackup}
          />
          バックアップを読み込む（JSON）
        </label>
        {reading && <p role="status">ファイルを確認しています…</p>}
        {pending && (
          <ConfirmDialog
            title="バックアップで上書きしますか？"
            confirmLabel="上書きして復元"
            onConfirm={restoreBackup}
            onCancel={() => {
              setPending(null);
              fileInput.current?.focus();
            }}
          >
            <strong>{pending.filename}</strong>
            <p>
              このファイルの車両 {pending.data.vehicles.length} 台、予約{" "}
              {pending.data.reservations.length} 件、走行記録 {pending.data.trips.length} 件で
              現在のデータを置き換えます。
            </p>
          </ConfirmDialog>
        )}
      </Panel>
      <Panel className="stack utility-panel">
        <div className="section-heading">
          <div>
            <h2>デモデータに戻す</h2>
            <p className="muted">現在のデータを削除し、今日を基準にデモデータを作り直します。</p>
          </div>
        </div>
        <div>
          <button
            className="button button-secondary"
            type="button"
            disabled={reading}
            onClick={() => {
              setPending(null);
              setMessage(null);
              setConfirmReset(true);
            }}
          >
            デモデータに戻す
          </button>
        </div>
        {confirmReset && (
          <ConfirmDialog
            title="デモデータに戻しますか？"
            confirmLabel="デモデータで上書き"
            onConfirm={restoreDemo}
            onCancel={() => setConfirmReset(false)}
          >
            <p>現在の車両、予約、走行記録をデモデータで置き換えます。</p>
          </ConfirmDialog>
        )}
      </Panel>
    </div>
  );
}
