import { Badge } from "@/components/ui";
import { getReservationStatus } from "@/lib/reservations";

const labels = {
  cancelled: { text: "取消済み", tone: "gray" },
  recorded: { text: "記録済み", tone: "green" },
  upcoming: { text: "予約済み", tone: "blue" },
  "in-use": { text: "利用中", tone: "green" },
  unrecorded: { text: "走行未記録", tone: "amber" },
} as const;

export function ReservationStatusBadge({
  status,
}: {
  status: ReturnType<typeof getReservationStatus>;
}) {
  const { text, tone } = labels[status];
  return <Badge tone={tone}>{text}</Badge>;
}
