"use client";

import { useState, type ChangeEvent } from "react";
import { useApp } from "@/components/app-context";
import { Icon, Loading, PageHeading, Panel } from "@/components/ui";
import { parseBackup, stringifyBackup } from "@/lib/storage";
import type { Dataset } from "@/lib/types";
import { downloadFile } from "./download-file";

export function BackupScreen() {
  const { data, now, commit, reset } = useApp();
  const [pending, setPending] = useState<{ data: Dataset; filename: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  if (!data || !now) return <Loading />;

  async function readBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPending(null);
    setConfirmReset(false);
    setMessage(null);
    setReading(true);
    try {
      const contents = await file.text();
      setPending({ data: parseBackup(contents), filename: file.name });
    } catch (error) {
      setMessage({
        tone: "error",
        text:
          error instanceof Error && !(error instanceof DOMException)
            ? error.message
            : "ファイルを読み込めませんでした。",
      });
    } finally {
      setReading(false);
    }
  }

  function restoreBackup() {
    if (!pending || !commit(pending.data)) return;
    setPending(null);
    setMessage({ tone: "success", text: "バックアップを復元しました。" });
  }

  function restoreDemo() {
    if (!reset()) return;
    setConfirmReset(false);
    setMessage({ tone: "success", text: "デモデータに戻しました。" });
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
      <Panel className="stack utility-panel">
        <div className="section-heading">
          <div>
            <h2>
              <Icon name="download" />
              データを書き出す
            </h2>
            <p className="muted">車両、予約、走行記録を1つの JSON ファイルとして保存します。</p>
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
          <div className="notice notice-warning stack">
            <strong>{pending.filename}</strong>
            <p>
              車両 {pending.data.vehicles.length} 台、予約 {pending.data.reservations.length}{" "}
              件、走行記録 {pending.data.trips.length} 件で現在のデータを上書きします。
            </p>
            <div className="form-actions">
              <button
                className="button button-secondary"
                type="button"
                onClick={() => setPending(null)}
              >
                やめる
              </button>
              <button className="button button-primary" type="button" onClick={restoreBackup}>
                上書きして復元
              </button>
            </div>
          </div>
        )}
      </Panel>
      <Panel className="stack utility-panel">
        <div className="section-heading">
          <div>
            <h2>デモデータに戻す</h2>
            <p className="muted">現在のデータを削除し、今日を基準にデモデータを作り直します。</p>
          </div>
        </div>
        {confirmReset ? (
          <div className="notice notice-warning stack">
            <p>現在の車両、予約、走行記録をデモデータで置き換えます。</p>
            <div className="form-actions">
              <button
                className="button button-secondary"
                type="button"
                onClick={() => setConfirmReset(false)}
              >
                やめる
              </button>
              <button className="button button-danger" type="button" onClick={restoreDemo}>
                デモデータで上書き
              </button>
            </div>
          </div>
        ) : (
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
        )}
      </Panel>
    </div>
  );
}
