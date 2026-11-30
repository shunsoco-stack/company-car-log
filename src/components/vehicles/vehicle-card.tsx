import Link from "next/link";
import { Badge, Icon } from "@/components/ui";
import { recordPath } from "@/lib/routes";
import type { Vehicle, VehicleStatus } from "@/lib/types";
import { vehicleStatuses } from "@/lib/vehicles";
import styles from "./vehicles-screen.module.css";

const statusTones = { active: "green", maintenance: "amber", inactive: "gray" } as const;

export function VehicleStatusBadge({ status }: { status: VehicleStatus }) {
  return <Badge tone={statusTones[status]}>{vehicleStatuses[status]}</Badge>;
}

export function VehicleCard({ vehicle }: { vehicle: Vehicle }) {
  const reservationQuery = new URLSearchParams({ vehicle: vehicle.id });

  return (
    <article className={["panel", "stack", styles.card].join(" ")}>
      <div className={styles.cardHeading}>
        <span className={styles.vehicleIcon}>
          <Icon name="car" size={24} />
        </span>
        <div>
          <h2>{vehicle.name}</h2>
          <p className="muted">
            {vehicle.category} ・ {vehicle.fuel}
          </p>
        </div>
        <VehicleStatusBadge status={vehicle.status} />
      </div>
      <dl className={"detail-grid " + styles.cardDetails}>
        <div>
          <dt>現在のメーター</dt>
          <dd className="numeric">{vehicle.odometer.toLocaleString("ja-JP")} km</dd>
        </div>
        <div>
          <dt>車検日</dt>
          <dd className="numeric">{vehicle.inspectionDate || "未入力"}</dd>
        </div>
      </dl>
      <div className={styles.cardActions}>
        {vehicle.status === "active" && (
          <Link
            className="button button-secondary"
            href={"/reservations/new?" + reservationQuery}
            aria-label={vehicle.name + "を予約する"}
          >
            予約する
          </Link>
        )}
        <Link
          className="button button-quiet"
          href={recordPath("vehicles", vehicle.id)}
          aria-label={vehicle.name + "の詳細・走行履歴"}
        >
          詳細・走行履歴 <Icon name="chevron-right" size={16} />
        </Link>
      </div>
    </article>
  );
}
