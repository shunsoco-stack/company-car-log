"use client";

import { useId, useMemo, useState } from "react";
import { useApp } from "@/components/app-context";
import { downloadFile } from "@/components/backup/download-file";
import { EmptyState, Icon, Loading, PageHeading, Panel } from "@/components/ui";
import { buildTripCsv, tripCsvFilename } from "@/lib/csv";
import { isDate, monthRange, weekRange } from "@/lib/dates";
import { aggregateTrips } from "@/lib/stats";
import { formatFuelLiters } from "@/lib/trips";
import type { Dataset } from "@/lib/types";
import styles from "./stats-screen.module.css";

const periods = [
  { id: "week", label: "今週" },
  { id: "month", label: "今月" },
  { id: "custom", label: "期間指定" },
] as const;

const groups = [
  { id: "vehicle", label: "車両別" },
  { id: "person", label: "利用者別" },
] as const;

const number = new Intl.NumberFormat("ja-JP");

function StatsContent({ data, today }: { data: Dataset; today: string }) {
  const [period, setPeriod] = useState<(typeof periods)[number]["id"]>("month");
  const [group, setGroup] = useState<(typeof groups)[number]["id"]>("vehicle");
  const [customRange, setCustomRange] = useState(() => weekRange(today));
  const rangeError = useId();
  const range =
    period === "week" ? weekRange(today) : period === "month" ? monthRange(today) : customRange;
  const { start, end } = range;
  const validRange = isDate(start) && isDate(end) && start <= end;
  const { trips, vehicles } = data;
  const summary = useMemo(
    () => (validRange ? aggregateTrips(trips, vehicles, { start, end }, group) : []),
    [end, group, start, trips, validRange, vehicles],
  );
  const totals = summary.reduce(
    (total, row) => ({
      distance: total.distance + row.distance,
      count: total.count + row.count,
      fuelCentiliters: total.fuelCentiliters + row.fuelCentiliters,
      fuelYen: total.fuelYen + row.fuelYen,
    }),
    { distance: 0, count: 0, fuelCentiliters: 0, fuelYen: 0 },
  );
  const maxDistance = summary[0]?.distance || 1;
  const metrics = [
    { label: "総走行距離", value: number.format(totals.distance), unit: "km" },
    { label: "走行回数", value: number.format(totals.count), unit: "回" },
    { label: "給油量", value: formatFuelLiters(totals.fuelCentiliters), unit: "L" },
    { label: "給油金額", value: number.format(totals.fuelYen), unit: "円" },
  ];

  function exportTrips() {
    const selected = trips.filter(({ returnedAt }) => {
      const date = returnedAt.slice(0, 10);
      return date >= start && date <= end;
    });
    downloadFile(
      buildTripCsv(selected, vehicles),
      tripCsvFilename("全車両", today),
      "text/csv;charset=utf-8",
    );
  }

  return (
    <div className="stack">
      <PageHeading
        title="走行集計"
        description="帰着日を基準に、期間内の走行と給油を集計します。"
        action={
          <button
            type="button"
            className="button button-secondary"
            disabled={!totals.count}
            onClick={exportTrips}
          >
            <Icon name="download" size={18} /> CSVを出力
          </button>
        }
      />
      <Panel className="stack">
        <div className="section-heading">
          <h2>集計期間</h2>
          {validRange && (
            <p className="muted numeric">
              {start} 〜 {end}
            </p>
          )}
        </div>
        <div className={styles.options} role="group" aria-label="集計期間">
          {periods.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={period === id ? "button button-primary" : "button button-secondary"}
              aria-pressed={period === id}
              onClick={() => setPeriod(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {period === "custom" && (
          <div className="form-grid">
            <label className="field">
              <span>開始日</span>
              <input
                type="date"
                aria-invalid={!isDate(customRange.start)}
                aria-describedby={!validRange ? rangeError : undefined}
                value={customRange.start}
                onChange={(event) => setCustomRange({ ...customRange, start: event.target.value })}
              />
            </label>
            <label className="field">
              <span>終了日</span>
              <input
                type="date"
                aria-invalid={!isDate(customRange.end) || (isDate(start) && end < start)}
                aria-describedby={!validRange ? rangeError : undefined}
                value={customRange.end}
                onChange={(event) => setCustomRange({ ...customRange, end: event.target.value })}
              />
            </label>
            {!validRange && (
              <p className="field-wide notice notice-error" role="alert" id={rangeError}>
                開始日と終了日を入力し、終了日は開始日以降にしてください。
              </p>
            )}
          </div>
        )}
      </Panel>
      {validRange && (
        <>
          <dl className={styles.metrics} aria-label="集計結果の合計">
            {metrics.map(({ label, value, unit }) => (
              <div className="panel" key={label}>
                <dt className="muted">{label}</dt>
                <dd className="numeric">
                  {value} <span>{unit}</span>
                </dd>
              </div>
            ))}
          </dl>
          <Panel className="stack">
            <div className="section-heading">
              <h2>走行の内訳</h2>
              <div className={styles.options} role="group" aria-label="集計単位">
                {groups.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    className={group === id ? "button button-primary" : "button button-secondary"}
                    aria-pressed={group === id}
                    onClick={() => setGroup(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {summary.length ? (
              <div className="table-scroll" tabIndex={0} role="region" aria-label="走行の内訳">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">{group === "vehicle" ? "車両" : "利用者"}</th>
                      <th scope="col">走行距離</th>
                      <th scope="col">回数</th>
                      <th scope="col">給油量</th>
                      <th scope="col">給油金額</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.map((row) => (
                      <tr key={row.id}>
                        <th scope="row">{row.name}</th>
                        <td className="numeric">
                          {number.format(row.distance)} km
                          <span className={styles.distanceTrack} aria-hidden="true">
                            <span
                              className={styles.distanceBar}
                              style={{ width: (row.distance * 100) / maxDistance + "%" }}
                            />
                          </span>
                        </td>
                        <td className="numeric">{number.format(row.count)} 回</td>
                        <td className="numeric">{formatFuelLiters(row.fuelCentiliters)} L</td>
                        <td className="numeric">{number.format(row.fuelYen)} 円</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState>
                この期間の走行記録はありません。集計期間を変更して確認してください。
              </EmptyState>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}

export function StatsScreen() {
  const { data, now } = useApp();
  if (!data || !now) return <Loading />;
  return <StatsContent data={data} today={now.slice(0, 10)} />;
}
