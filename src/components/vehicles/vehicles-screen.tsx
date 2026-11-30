"use client";

import { useState } from "react";
import { useApp } from "@/components/app-context";
import { EmptyState, Icon, Loading, PageHeading, Panel } from "@/components/ui";
import type { Vehicle } from "@/lib/types";
import { vehicleStatuses } from "@/lib/vehicles";
import { VehicleCard } from "./vehicle-card";
import { VehicleForm } from "./vehicle-form";
import styles from "./vehicles-screen.module.css";

export function VehiclesScreen() {
  const { data, commit } = useApp();
  const [adding, setAdding] = useState(false);
  const [status, setStatus] = useState("");
  const [savedName, setSavedName] = useState("");

  if (!data) return <Loading />;

  const vehicles = status
    ? data.vehicles.filter((vehicle) => vehicle.status === status)
    : data.vehicles;

  function addVehicle(vehicle: Vehicle) {
    if (!data || !commit({ ...data, vehicles: [...data.vehicles, vehicle] })) return false;
    setStatus("");
    setSavedName(vehicle.name);
    setAdding(false);
    return true;
  }

  return (
    <div className="stack">
      <PageHeading
        title="車両一覧"
        description="車両の状態、メーター、走行履歴を確認できます。"
        action={
          <button
            type="button"
            className="button button-primary"
            aria-expanded={adding}
            aria-controls={adding ? "vehicle-add" : undefined}
            onClick={() => {
              setSavedName("");
              setAdding((previous) => !previous);
            }}
          >
            <Icon name="plus" size={18} /> 車両を追加
          </button>
        }
      />
      {adding && (
        <Panel id="vehicle-add" className="stack">
          <h2>車両の登録</h2>
          <VehicleForm onSave={addVehicle} onCancel={() => setAdding(false)} />
        </Panel>
      )}
      {savedName && (
        <p className="notice notice-success" role="status">
          {savedName}を登録しました。
        </p>
      )}
      <div className={styles.filters}>
        <p className="muted">{vehicles.length} 台</p>
        <label className="field">
          <span>車両の状態</span>
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">すべて</option>
            {Object.entries(vehicleStatuses).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {vehicles.length > 0 ? (
        <div className={styles.grid}>
          {vehicles.map((vehicle) => (
            <VehicleCard key={vehicle.id} vehicle={vehicle} />
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState>
            {status ? "選択した状態の車両はありません。" : "登録されている車両はありません。"}
          </EmptyState>
        </Panel>
      )}
    </div>
  );
}
