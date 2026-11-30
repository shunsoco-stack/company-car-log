"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/components/app-context";
import { EmptyState, Icon, Loading, PageHeading, Panel } from "@/components/ui";
import { addDays, formatDateTime, weekRange } from "@/lib/dates";
import { getReservationStatus, getUnrecordedReservations } from "@/lib/reservations";
import { recordPath } from "@/lib/routes";
import { vehicleStatuses } from "@/lib/vehicles";
import { ReservationStatusBadge } from "./reservation-status";

const calendarDate = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "UTC",
  month: "numeric",
  day: "numeric",
  weekday: "short",
});

function dayLabel(day: string) {
  return calendarDate.format(new Date(`${day}T00:00:00Z`));
}

function newReservationPath(date: string, vehicle?: string) {
  const query = new URLSearchParams({ date });
  if (vehicle) query.set("vehicle", vehicle);
  return `/reservations/new?${query}`;
}

export function ReservationBoard() {
  const { data, now } = useApp();
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<"week" | "day">("week");
  const [vehicleFilter, setVehicleFilter] = useState("");

  if (!data || !now) return <Loading />;

  const today = now.slice(0, 10);
  const date = selected ?? today;
  const week = weekRange(date);
  const advance = view === "week" ? 7 : 1;
  const days =
    view === "week" ? Array.from({ length: 7 }, (_, index) => addDays(week.start, index)) : [date];
  const vehicles = data.vehicles.filter(({ id }) => !vehicleFilter || id === vehicleFilter);
  const unrecorded = getUnrecordedReservations(data.reservations, data.trips, now);
  const reservations = [...data.reservations].sort((first, second) =>
    first.start.localeCompare(second.start),
  );

  return (
    <div className="stack">
      <PageHeading
        title="予約表"
        description="社用車の空き時間と返却予定を確認できます。"
        action={
          <Link className="button button-primary" href={newReservationPath(date, vehicleFilter)}>
            <Icon name="plus" size={19} />
            予約を作成
          </Link>
        }
      />
      <Panel className="schedule-panel">
        <div className="section-heading calendar-toolbar">
          <div>
            <h2 className="numeric" aria-live="polite">
              {view === "week"
                ? `${dayLabel(week.start)} ～ ${dayLabel(week.end)}`
                : dayLabel(date)}
            </h2>
            <p className="muted">{date.slice(0, 4)}年・日本時間</p>
          </div>
          <div className="toolbar-actions">
            <div className="button-group" role="group" aria-label="表示期間">
              <button type="button" aria-pressed={view === "week"} onClick={() => setView("week")}>
                週
              </button>
              <button type="button" aria-pressed={view === "day"} onClick={() => setView("day")}>
                日
              </button>
            </div>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setSelected(null)}
            >
              今日
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={view === "week" ? "前の週" : "前の日"}
              onClick={() => setSelected(addDays(date, -advance))}
            >
              <Icon name="chevron-left" size={18} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={view === "week" ? "次の週" : "次の日"}
              onClick={() => setSelected(addDays(date, advance))}
            >
              <Icon name="chevron-right" size={18} />
            </button>
          </div>
        </div>
        <div className="schedule-tools">
          <label className="compact-field">
            <span>車両</span>
            <select
              value={vehicleFilter}
              onChange={(event) => setVehicleFilter(event.target.value)}
            >
              <option value="">すべての車両</option>
              {vehicleFilter && !vehicles.length && (
                <option value={vehicleFilter} disabled>
                  選択した車両はありません
                </option>
              )}
              {data.vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.name}
                </option>
              ))}
            </select>
          </label>
          {view === "week" && (
            <p className="muted">
              週の予定は横にスクロールして確認できます。「日」で1日の予定を表示します。
            </p>
          )}
        </div>
        {vehicles.length ? (
          <div
            className="table-scroll schedule-scroll"
            role="region"
            aria-label="車両別予約表"
            tabIndex={0}
          >
            <table className={`schedule-table schedule-view-${view}`}>
              <thead>
                <tr>
                  <th scope="col">車両</th>
                  {days.map((day) => (
                    <th
                      key={day}
                      scope="col"
                      className={day === today ? "schedule-today" : undefined}
                    >
                      <time dateTime={day}>{dayLabel(day)}</time>
                      {day === today && <span className="today-label">今日</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {vehicles.map((vehicle) => (
                  <tr key={vehicle.id}>
                    <th scope="row">
                      <Link href={recordPath("vehicles", vehicle.id)}>{vehicle.name}</Link>
                      <span className="muted">{vehicleStatuses[vehicle.status]}</span>
                    </th>
                    {days.map((day) => {
                      const nextDay = addDays(day, 1);
                      const dayReservations = reservations.filter(
                        ({ vehicleId, start, end }) =>
                          vehicleId === vehicle.id &&
                          start < `${nextDay}T00:00` &&
                          end > `${day}T00:00`,
                      );
                      const bookable = vehicle.status === "active" && day >= today;
                      return (
                        <td key={day} className={day === today ? "schedule-today" : undefined}>
                          <div className="schedule-cell">
                            {dayReservations.map((reservation) => {
                              const status = getReservationStatus(reservation, data.trips, now);
                              const start = reservation.start.startsWith(day)
                                ? reservation.start.slice(11)
                                : "前日以前";
                              const end = reservation.end.startsWith(day)
                                ? reservation.end.slice(11)
                                : "翌日以降";
                              return (
                                <Link
                                  key={reservation.id}
                                  className={`schedule-reservation schedule-${status}`}
                                  href={recordPath("reservations", reservation.id)}
                                >
                                  <span className="schedule-time numeric">
                                    {start} ～ {end}
                                  </span>
                                  <strong>{reservation.purpose}</strong>
                                  <span className="muted">{reservation.person}</span>
                                  <ReservationStatusBadge status={status} />
                                </Link>
                              );
                            })}
                            {bookable && (
                              <Link
                                className="schedule-add"
                                href={newReservationPath(day, vehicle.id)}
                                aria-label={`${dayLabel(day)}の${vehicle.name}を予約`}
                              >
                                <Icon name="plus" size={14} />
                                予約
                              </Link>
                            )}
                            {!dayReservations.length && !bookable && (
                              <span className="muted">—</span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState>
            {data.vehicles.length ? (
              <>
                <p>選択していた車両が現在のデータにありません。</p>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => setVehicleFilter("")}
                >
                  すべての車両を表示
                </button>
              </>
            ) : (
              <>
                <p>車両が登録されていません。車両を登録すると予約表に表示されます。</p>
                <Link className="button button-secondary" href="/vehicles">
                  車両一覧へ
                </Link>
              </>
            )}
          </EmptyState>
        )}
      </Panel>
      <Panel className="unrecorded-panel">
        <div className="section-heading">
          <div>
            <h2>
              <Icon name="clock" size={22} />
              走行未記録の返却 <span className="count-badge">{unrecorded.length}件</span>
            </h2>
            <p className="muted">全車両のうち、返却予定時刻を過ぎて走行記録がない予約です。</p>
          </div>
        </div>
        {unrecorded.length ? (
          <ul className="activity-list">
            {unrecorded.map((reservation) => (
              <li key={reservation.id}>
                <div>
                  <strong>
                    {data.vehicles.find(({ id }) => id === reservation.vehicleId)?.name ??
                      "車両情報なし"}{" "}
                    · {reservation.purpose}
                  </strong>
                  <p className="muted">
                    {formatDateTime(reservation.end)} 返却予定 · {reservation.person}
                  </p>
                </div>
                <Link
                  className="button button-secondary"
                  href={recordPath("reservations", reservation.id, { record: "1" })}
                >
                  走行を記録 <Icon name="arrow-right" size={16} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState>未記録の返却はありません。</EmptyState>
        )}
      </Panel>
    </div>
  );
}
