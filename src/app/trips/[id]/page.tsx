import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { TripDetail } from "@/components/trips/trip-detail";
import { staticRecordParams } from "@/lib/routes";

export const generateStaticParams = staticRecordParams;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<Loading />}>
      <TripDetail id={id} />
    </Suspense>
  );
}
