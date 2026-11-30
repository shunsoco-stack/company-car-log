"use client";

import Link from "next/link";
import { useApp } from "@/components/app-context";
import { BackLink, Badge, EmptyState, Loading, PageHeading, Panel } from "@/components/ui";
import { useRecordLocation } from "@/components/use-record-location";
import { formatDateTime } from "@/lib/dates";
import { recordPath } from "@/lib/routes";
import { calculateDistance, formatFuelLiters } from "@/lib/trips";

const numbers = new Intl.NumberFormat("ja-JP");

export function TripDetail({ id }: { id?: string }) {
  const { data } = useApp();
  const location = useRecordLocation(id);
  if (!data || !location) return <Loading />;

  const trip = data.trips.find((entry) => entry.id === location.id);
  const reservation = data.reservations.find(({ id }) => id === trip?.reservationId);
  const vehicle = data.vehicles.find(({ id }) => id === trip?.vehicleId);
  if (!trip || !reservation || !vehicle) {
    return (
      <div className="stack">
        <BackLink href="/vehicles">車両一覧へ戻る</BackLink>
        <PageHeading title="走行記録が見つかりません" />
        <Panel>
          <EmptyState>
            このブラウザーに該当する走行記録がありません。車両の走行履歴から選び直してください。
          </EmptyState>
        </Panel>
      </div>
    );
  }

  return (
    <div className="stack">
      <BackLink href={recordPath("vehicles", vehicle.id)}>車両の走行履歴へ戻る</BackLink>
      <PageHeading title="走行記録" description={`${vehicle.name} · ${reservation.purpose}`} />
      <Panel>
        <div className="section-heading">
          <h2>帰着と走行距離</h2>
          <Badge tone={trip.hasIssue ? "amber" : "green"}>
            {trip.hasIssue ? "異常・傷あり" : "異常・傷なし"}
          </Badge>
        </div>
        <dl className="detail-grid">
          <div>
            <dt>利用者</dt>
            <dd>{trip.person}</dd>
          </div>
          <div>
            <dt>帰着日時（日本時間）</dt>
            <dd className="numeric">{formatDateTime(trip.returnedAt)}</dd>
          </div>
          <div>
            <dt>出発時のメーター</dt>
            <dd className="numeric">{numbers.format(trip.departureOdometer)} km</dd>
          </div>
          <div>
            <dt>帰着時のメーター</dt>
            <dd className="numeric">{numbers.format(trip.returnOdometer)} km</dd>
          </div>
          <div>
            <dt>走行距離</dt>
            <dd className="numeric">
              {numbers.format(calculateDistance(trip.departureOdometer, trip.returnOdometer))} km
            </dd>
          </div>
          <div>
            <dt>給油量</dt>
            <dd className="numeric">
              {trip.fuelCentiliters === null
                ? "なし"
                : `${formatFuelLiters(trip.fuelCentiliters)} L`}
            </dd>
          </div>
          <div>
            <dt>給油金額</dt>
            <dd className="numeric">
              {trip.fuelYen === null ? "—" : `${numbers.format(trip.fuelYen)} 円`}
            </dd>
          </div>
          <div className="field-wide">
            <dt>コメント</dt>
            <dd className="preserve-text">{trip.comment || "—"}</dd>
          </div>
        </dl>
        <div className="form-actions">
          <Link
            className="button button-secondary"
            href={recordPath("reservations", reservation.id)}
          >
            予約の詳細へ
          </Link>
        </div>
      </Panel>
    </div>
  );
}
