import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { ReservationDetail } from "@/components/reservations/reservation-detail";
import { staticRecordParams } from "@/lib/routes";

export const generateStaticParams = staticRecordParams;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<Loading />}>
      <ReservationDetail id={id} />
    </Suspense>
  );
}
