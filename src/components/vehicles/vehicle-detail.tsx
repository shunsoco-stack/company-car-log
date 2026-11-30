"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/components/app-context";
import { downloadFile } from "@/components/backup/download-file";
import { BackLink, EmptyState, Icon, Loading, PageHeading, Panel } from "@/components/ui";
import { useRecordLocation } from "@/components/use-record-location";
import { buildTripCsv, tripCsvFilename } from "@/lib/csv";
import type { Vehicle } from "@/lib/types";
import { VehicleStatusBadge } from "./vehicle-card";
import { VehicleForm } from "./vehicle-form";
import { VehicleHistory } from "./vehicle-history";

export function VehicleDetail({ id }: { id?: string }) {
  const { data, now, commit } = useApp();
  const location = useRecordLocation(id);
  const [editing, setEditing] = useState(false);
  const [editSnapshot, setEditSnapshot] = useState<Vehicle | null>(null);
  const [saved, setSaved] = useState(false);

  if (!location || !data || !now) return <Loading />;

  const vehicle = data.vehicles.find((entry) => entry.id === location.id);
  if (!vehicle) {
    return (
      <div className="stack">
        <BackLink href="/vehicles">車両一覧へ戻る</BackLink>
        <PageHeading title="車両が見つかりません" />
        <Panel>
          <EmptyState>このブラウザに該当する車両データがありません。</EmptyState>
        </Panel>
      </div>
    );
  }

  const history = data.trips
    .filter((trip) => trip.vehicleId === vehicle.id)
    .sort((first, second) => second.returnedAt.localeCompare(first.returnedAt));
  const reservationQuery = new URLSearchParams({ vehicle: vehicle.id });

  function updateVehicle(updated: Vehicle) {
    if (!data) return false;
    const current = data.vehicles.find((entry) => entry.id === updated.id);
    const next =
      current && editSnapshot && updated.odometer === editSnapshot.odometer
        ? { ...updated, odometer: current.odometer }
        : updated;
    const vehicles = data.vehicles.map((entry) => (entry.id === next.id ? next : entry));
    if (!commit({ ...data, vehicles })) return false;
    setEditing(false);
    setEditSnapshot(null);
    setSaved(true);
    return true;
  }

  function exportHistory() {
    if (!data || !now || !vehicle) return;
    downloadFile(
      buildTripCsv(history, data.vehicles),
      tripCsvFilename(vehicle.name, now.slice(0, 10)),
      "text/csv;charset=utf-8",
    );
  }

  return (
    <div className="stack">
      <BackLink href="/vehicles">車両一覧へ戻る</BackLink>
      <PageHeading
        title={vehicle.name}
        description={`${vehicle.category} ・ ${vehicle.fuel}`}
        action={
          vehicle.status === "active" && (
            <Link href={`/reservations/new?${reservationQuery}`} className="button button-primary">
              <Icon name="plus" size={18} />
              この車両を予約
            </Link>
          )
        }
      />
      {saved && (
        <p className="notice notice-success" role="status">
          車両情報を保存しました。
        </p>
      )}

      <Panel className="stack vehicle-detail-summary">
        <div className="section-heading">
          <h2>車両情報</h2>
          {!editing && (
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                setSaved(false);
                setEditSnapshot(vehicle);
                setEditing(true);
              }}
            >
              車両情報を編集
            </button>
          )}
        </div>
        {editing ? (
          <VehicleForm
            vehicle={vehicle}
            onSave={updateVehicle}
            onCancel={() => {
              setEditing(false);
              setEditSnapshot(null);
            }}
          />
        ) : (
          <>
            <dl className="detail-grid">
              <div>
                <dt>状態</dt>
                <dd>
                  <VehicleStatusBadge status={vehicle.status} />
                </dd>
              </div>
              <div>
                <dt>現在のオドメーター</dt>
                <dd className="numeric">{vehicle.odometer.toLocaleString("ja-JP")} km</dd>
              </div>
              <div>
                <dt>車両区分</dt>
                <dd>{vehicle.category}</dd>
              </div>
              <div>
                <dt>燃料</dt>
                <dd>{vehicle.fuel}</dd>
              </div>
              <div>
                <dt>車検日</dt>
                <dd className="numeric">{vehicle.inspectionDate || "未入力"}</dd>
              </div>
            </dl>
            <p className="muted">車検日は参考情報です。このアプリでは期限管理を行いません。</p>
          </>
        )}
      </Panel>

      <Panel className="stack">
        <div className="section-heading">
          <h2>走行履歴</h2>
          <button
            type="button"
            className="button button-secondary"
            onClick={exportHistory}
            disabled={!history.length}
          >
            <Icon name="download" size={18} />
            CSVを出力
          </button>
        </div>
        <VehicleHistory history={history} />
      </Panel>
    </div>
  );
}
