import Link from "next/link";
import { Badge, EmptyState } from "@/components/ui";
import { formatDateTime } from "@/lib/dates";
import { recordPath } from "@/lib/routes";
import { calculateDistance, formatFuelLiters } from "@/lib/trips";
import type { Trip } from "@/lib/types";

export function VehicleHistory({ history }: { history: Trip[] }) {
  if (!history.length) return <EmptyState>この車両の走行記録はありません。</EmptyState>;

  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="走行履歴">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">帰着日時</th>
            <th scope="col">利用者</th>
            <th scope="col">オドメーター（km）</th>
            <th scope="col">距離</th>
            <th scope="col">給油</th>
            <th scope="col">状態</th>
          </tr>
        </thead>
        <tbody>
          {history.map((trip, index) => {
            const earlierTrip = history[index + 1];
            const hasGap =
              earlierTrip &&
              earlierTrip.returnedAt < trip.returnedAt &&
              earlierTrip.returnOdometer !== trip.departureOdometer;

            return (
              <tr key={trip.id}>
                <th scope="row">
                  <Link href={recordPath("trips", trip.id)} className="button button-quiet numeric">
                    {formatDateTime(trip.returnedAt)}
                  </Link>
                </th>
                <td>{trip.person}</td>
                <td className="numeric">
                  {trip.departureOdometer.toLocaleString("ja-JP")} →{" "}
                  {trip.returnOdometer.toLocaleString("ja-JP")}
                  {hasGap && <Badge tone="amber">前回と差あり</Badge>}
                </td>
                <td className="numeric">
                  {calculateDistance(trip.departureOdometer, trip.returnOdometer).toLocaleString(
                    "ja-JP",
                  )}{" "}
                  km
                </td>
                <td className="numeric">
                  {trip.fuelCentiliters === null
                    ? "—"
                    : `${formatFuelLiters(trip.fuelCentiliters)} L`}
                </td>
                <td>{trip.hasIssue ? <Badge tone="amber">異常・傷あり</Badge> : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
