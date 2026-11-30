"use client";

import { useRef, useState } from "react";
import { useApp } from "@/components/app-context";
import { EmptyState, Icon, Loading, PageHeading, Panel } from "@/components/ui";
import type { Vehicle } from "@/lib/types";
import { filterVehicles, vehicleStatuses } from "@/lib/vehicles";
import { VehicleCard } from "./vehicle-card";
import { VehicleForm } from "./vehicle-form";
import styles from "./vehicles-screen.module.css";

export function VehiclesScreen() {
  const { data, commit } = useApp();
  const [adding, setAdding] = useState(false);
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [savedName, setSavedName] = useState("");
  const addButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  if (!data) return <Loading />;

  const vehicles = filterVehicles(data.vehicles, status, query);

  function clearFilters() {
    setStatus("");
    setQuery("");
  }

  function closeForm() {
    setAdding(false);
    addButton.current?.focus();
  }

  function addVehicle(vehicle: Vehicle) {
    if (!data || !commit({ ...data, vehicles: [...data.vehicles, vehicle] })) return false;
    clearFilters();
    setSavedName(vehicle.name);
    closeForm();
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
            ref={addButton}
            aria-expanded={adding}
            aria-controls="vehicle-add"
            onClick={() => {
              setSavedName("");
              setAdding((previous) => !previous);
            }}
          >
            <Icon name="plus" size={18} /> 車両を追加
          </button>
        }
      />
      <div id="vehicle-add" hidden={!adding}>
        {adding && (
          <Panel className="stack">
            <h2>車両の登録</h2>
            <VehicleForm onSave={addVehicle} onCancel={closeForm} />
          </Panel>
        )}
      </div>
      {savedName && (
        <p className="notice notice-success" role="status">
          {savedName}を登録しました。
        </p>
      )}
      <div className={styles.filters}>
        <label className="field">
          <span>車両を検索</span>
          <input
            ref={searchInput}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="呼び名・区分・燃料"
          />
        </label>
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
      <p className="muted" role="status">
        {vehicles.length} 台
      </p>
      {vehicles.length > 0 ? (
        <div className={styles.grid}>
          {vehicles.map((vehicle) => (
            <VehicleCard key={vehicle.id} vehicle={vehicle} />
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState>
            {data.vehicles.length ? (
              <>
                <p>検索条件に一致する車両がありません。</p>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => {
                    clearFilters();
                    searchInput.current?.focus();
                  }}
                >
                  検索条件をクリア
                </button>
              </>
            ) : (
              <p>登録されている車両がありません。「車両を追加」から登録できます。</p>
            )}
          </EmptyState>
        </Panel>
      )}
    </div>
  );
}
