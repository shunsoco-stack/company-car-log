"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/components/app-context";
import { TripForm } from "@/components/trips/trip-form";
import { BackLink, EmptyState, Icon, Loading, PageHeading, Panel } from "@/components/ui";
import { useRecordLocation } from "@/components/use-record-location";
import { formatDateTime } from "@/lib/dates";
import { getReservationStatus } from "@/lib/reservations";
import { recordPath } from "@/lib/routes";
import type { Reservation, Vehicle } from "@/lib/types";
import { ReservationForm } from "./reservation-form";
import { ReservationStatusBadge } from "./reservation-status";

export function ReservationDetail({ id }: { id?: string }) {
  const location = useRecordLocation(id);
  const { data, now } = useApp();
  if (!location || !data || !now) return <Loading />;

  const reservation = data.reservations.find((entry) => entry.id === location.id);
  const vehicle = data.vehicles.find((entry) => entry.id === reservation?.vehicleId);
  if (!reservation || !vehicle) {
    return (
      <div className="stack">
        <BackLink href="/">予約表へ戻る</BackLink>
        <PageHeading title="予約が見つかりません" />
        <Panel>
          <EmptyState>このブラウザーに該当する予約データがありません。</EmptyState>
        </Panel>
      </div>
    );
  }

  return (
    <ReservationContent
      key={`${reservation.id}:${location.query}`}
      reservation={reservation}
      vehicle={vehicle}
      openRecord={location.query.get("record") === "1"}
    />
  );
}

function ReservationContent({
  reservation,
  vehicle,
  openRecord,
}: {
  reservation: Reservation;
  vehicle: Vehicle;
  openRecord: boolean;
}) {
  const { data, now, commit } = useApp();
  const [mode, setMode] = useState<"details" | "edit" | "cancel" | "record">(
    openRecord ? "record" : "details",
  );
  if (!data || !now) return <Loading />;

  const status = getReservationStatus(reservation, data.trips, now);
  const trip = data.trips.find(({ reservationId }) => reservationId === reservation.id);
  const canChange = reservation.status === "active" && !trip;
  const canRecord = canChange && reservation.start <= now;

  function cancelReservation() {
    if (!data || !canChange) return;
    const reservations = data.reservations.map((entry) =>
      entry.id === reservation.id ? { ...entry, status: "cancelled" as const } : entry,
    );
    if (commit({ ...data, reservations })) setMode("details");
  }

  return (
    <div className="stack">
      <BackLink href="/">予約表へ戻る</BackLink>
      <PageHeading title={reservation.purpose} description={vehicle.name} />
      <Panel>
        <div className="section-heading">
          <h2>予約の詳細</h2>
          <ReservationStatusBadge status={status} />
        </div>
        <dl className="detail-grid">
          <div>
            <dt>車両</dt>
            <dd>
              <Link href={recordPath("vehicles", vehicle.id)}>{vehicle.name}</Link>
            </dd>
          </div>
          <div>
            <dt>予約者</dt>
            <dd>{reservation.person}</dd>
          </div>
          <div>
            <dt>出発日時</dt>
            <dd className="numeric">{formatDateTime(reservation.start)}</dd>
          </div>
          <div>
            <dt>返却予定日時</dt>
            <dd className="numeric">{formatDateTime(reservation.end)}</dd>
          </div>
          <div>
            <dt>行き先</dt>
            <dd>{reservation.destination || "—"}</dd>
          </div>
        </dl>
        {(trip || (canChange && mode === "details")) && (
          <div className="form-actions">
            {trip ? (
              <Link className="button button-primary" href={recordPath("trips", trip.id)}>
                走行記録を見る <Icon name="arrow-right" size={17} />
              </Link>
            ) : (
              <>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => setMode("cancel")}
                >
                  予約を取り消す
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => setMode("edit")}
                >
                  <Icon name="edit" size={17} />
                  編集
                </button>
                {canRecord && (
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => setMode("record")}
                  >
                    <Icon name="note" size={18} />
                    走行を記録
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </Panel>
      {canChange && mode === "edit" && (
        <ReservationForm
          reservation={reservation}
          initial={reservation}
          vehicles={data.vehicles.filter(
            (entry) => entry.status === "active" || entry.id === vehicle.id,
          )}
          onClose={() => setMode("details")}
        />
      )}
      {canChange && mode === "cancel" && (
        <Panel className="stack">
          <h2>この予約を取り消しますか？</h2>
          <p>この時間帯が空き、予約履歴には取消済みと表示されます。</p>
          <div className="form-actions">
            <button
              className="button button-secondary"
              type="button"
              onClick={() => setMode("details")}
            >
              戻る
            </button>
            <button className="button button-danger" type="button" onClick={cancelReservation}>
              取り消す
            </button>
          </div>
        </Panel>
      )}
      {canRecord && mode === "record" && (
        <TripForm
          reservation={reservation}
          vehicle={vehicle}
          now={now}
          onClose={() => setMode("details")}
        />
      )}
      {!canRecord && canChange && mode === "record" && (
        <Panel>
          <EmptyState>
            出発時刻以降に走行を入力できます。
            <button
              className="button button-secondary"
              type="button"
              onClick={() => setMode("details")}
            >
              予約の詳細へ
            </button>
          </EmptyState>
        </Panel>
      )}
    </div>
  );
}
