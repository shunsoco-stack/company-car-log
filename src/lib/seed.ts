import { addDays, addMinutes, toJstDate } from "./dates";
import { historicalDrives } from "./seed-history";
import type { Dataset, Reservation, Trip, Vehicle } from "./types";

const fleet: Array<Omit<Vehicle, "inspectionDate"> & { inspectionInDays: number | null }> = [
  {
    id: "green-wagon",
    name: "みどり号",
    category: "ステーションワゴン",
    fuel: "レギュラー",
    odometer: 38_412,
    status: "active",
    inspectionInDays: 127,
  },
  {
    id: "tool-van",
    name: "道具バン",
    category: "商用バン",
    fuel: "レギュラー",
    odometer: 82_735,
    status: "active",
    inspectionInDays: 63,
  },
  {
    id: "small-truck",
    name: "こぐまトラック",
    category: "小型トラック",
    fuel: "軽油",
    odometer: 64_108,
    status: "active",
    inspectionInDays: 204,
  },
  {
    id: "silver-hybrid",
    name: "シルバーHV",
    category: "コンパクトカー",
    fuel: "レギュラー（ハイブリッド）",
    odometer: 23_164,
    status: "active",
    inspectionInDays: 319,
  },
  {
    id: "site-van",
    name: "しろバン",
    category: "軽バン",
    fuel: "レギュラー",
    odometer: 47_926,
    status: "maintenance",
    inspectionInDays: 34,
  },
  {
    id: "old-flatbed",
    name: "旧型平ボディ",
    category: "小型トラック",
    fuel: "軽油",
    odometer: 147_508,
    status: "inactive",
    inspectionInDays: null,
  },
];

const scheduledWork: Array<Reservation & { dayOffset: number }> = [
  {
    id: "gauge-collection",
    vehicleId: "tool-van",
    dayOffset: -1,
    start: "15:12",
    end: "17:26",
    person: "野々村 智",
    purpose: "圧力計の引き取り",
    destination: "藤棚の計器室",
    status: "active",
  },
  {
    id: "material-check",
    vehicleId: "green-wagon",
    dayOffset: 0,
    start: "08:47",
    end: "11:18",
    person: "安西 さやか",
    purpose: "試験用の断熱材を確認",
    destination: "桜木の材料試験室",
    status: "active",
  },
  {
    id: "duct-inspection",
    vehicleId: "silver-hybrid",
    dayOffset: 0,
    start: "13:25",
    end: "16:40",
    person: "岡部 真弓",
    purpose: "空調ダクトの納まり確認",
    destination: "百合丘の会議棟",
    status: "active",
  },
  {
    id: "pump-handover",
    vehicleId: "small-truck",
    dayOffset: 0,
    start: "14:05",
    end: "17:32",
    person: "星野 拓海",
    purpose: "仮設ポンプの引き渡し",
    destination: "梨の木通りの機材倉庫",
    status: "cancelled",
  },
  {
    id: "wiring-delivery",
    vehicleId: "tool-van",
    dayOffset: 1,
    start: "07:52",
    end: "10:48",
    person: "瀬戸 陽介",
    purpose: "配線部材の持ち込み",
    destination: "青葉台の電気室",
    status: "active",
  },
  {
    id: "warehouse-survey",
    vehicleId: "green-wagon",
    dayOffset: 2,
    start: "13:42",
    end: "15:54",
    person: "桐谷 玲奈",
    purpose: "保管棚の寸法調査",
    destination: "浜風の共同倉庫",
    status: "active",
  },
  {
    id: "grille-removal",
    vehicleId: "small-truck",
    dayOffset: 4,
    start: "09:16",
    end: "13:07",
    person: "星野 拓海",
    purpose: "交換した吸気グリルの搬出",
    destination: "稲穂台の資材棟",
    status: "active",
  },
  {
    id: "safety-check",
    vehicleId: "silver-hybrid",
    dayOffset: 6,
    start: "15:21",
    end: "17:04",
    person: "野々村 智",
    purpose: "引き渡し前の安全確認",
    destination: "杉並木の新設棟",
    status: "active",
  },
];

export function createSeed(now: Date): Dataset {
  const today = toJstDate(now);
  const vehicles = fleet.map(({ inspectionInDays, ...vehicle }) => ({
    ...vehicle,
    inspectionDate: inspectionInDays === null ? "" : addDays(today, inspectionInDays),
  }));
  const vehicleById = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  const reservations: Reservation[] = [];
  const trips: Trip[] = [];

  const drives = [...historicalDrives].sort(
    (left, right) => right.daysAgo - left.daysAgo || left.start.localeCompare(right.start),
  );
  for (const drive of drives) {
    const vehicle = vehicleById.get(drive.vehicleId);
    if (!vehicle) throw new Error(`シードの車両が見つかりません（${drive.vehicleId}）`);

    const date = addDays(today, -drive.daysAgo);
    const end = `${date}T${drive.end}`;
    const departureOdometer = vehicle.odometer;
    const returnOdometer = departureOdometer + drive.distance;
    vehicle.odometer = returnOdometer;

    reservations.push({
      id: drive.id,
      vehicleId: drive.vehicleId,
      person: drive.person,
      purpose: drive.purpose,
      destination: drive.destination,
      start: `${date}T${drive.start}`,
      end,
      status: "active",
    });
    trips.push({
      id: `trip-${drive.id}`,
      reservationId: drive.id,
      vehicleId: drive.vehicleId,
      person: drive.person,
      returnedAt: addMinutes(end, drive.returnDelay),
      departureOdometer,
      returnOdometer,
      fuelCentiliters: drive.fuelCentiliters ?? null,
      fuelYen: drive.fuelYen ?? null,
      comment: drive.comment,
      hasIssue: drive.hasIssue ?? false,
    });
  }

  for (const { dayOffset, start, end, ...work } of scheduledWork) {
    const date = addDays(today, dayOffset);
    reservations.push({ ...work, start: `${date}T${start}`, end: `${date}T${end}` });
  }

  return { version: 1, vehicles, reservations, trips };
}
