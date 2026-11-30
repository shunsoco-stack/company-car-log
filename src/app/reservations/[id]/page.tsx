import { ReservationDetail } from "@/components/reservations/reservation-detail";
import { staticRecordParams } from "@/lib/routes";

export const generateStaticParams = staticRecordParams;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReservationDetail id={id} />;
}
