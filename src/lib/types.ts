export type VehicleStatus = "active" | "maintenance" | "inactive";

export interface Vehicle {
  id: string;
  name: string;
  category: string;
  fuel: string;
  inspectionDate: string;
  odometer: number;
  status: VehicleStatus;
}

export interface Reservation {
  id: string;
  vehicleId: string;
  purpose: string;
  destination: string;
  person: string;
  start: string;
  end: string;
  status: "active" | "cancelled";
}

export interface Trip {
  id: string;
  reservationId: string;
  vehicleId: string;
  person: string;
  returnedAt: string;
  departureOdometer: number;
  returnOdometer: number;
  fuelCentiliters: number | null;
  fuelYen: number | null;
  comment: string;
  hasIssue: boolean;
}

export interface Dataset {
  version: 1;
  vehicles: Vehicle[];
  reservations: Reservation[];
  trips: Trip[];
}

export interface DateRange {
  start: string;
  end: string;
}
