import { useRef, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui";
import type { Vehicle, VehicleStatus } from "@/lib/types";
import { resolveVehicleOdometer, validateVehicle, vehicleStatuses } from "@/lib/vehicles";

type VehicleFormProps = {
  vehicle?: Vehicle;
  onSave: (vehicle: Vehicle) => boolean;
  onCancel: () => void;
};

type VehicleFields = Omit<Vehicle, "id" | "odometer" | "status"> & {
  odometer: string;
  status: string;
};

const initialValues: VehicleFields = {
  name: "",
  category: "",
  fuel: "",
  inspectionDate: "",
  status: "active",
  odometer: "",
};

export function VehicleForm({ vehicle, onSave, onCancel }: VehicleFormProps) {
  const [form, setForm] = useState<VehicleFields>(
    vehicle ? { ...vehicle, odometer: String(vehicle.odometer) } : initialValues,
  );
  const [openedOdometer] = useState(vehicle?.odometer);
  const [error, setError] = useState("");
  const submittedSuccessfully = useRef(false);

  function change(field: keyof VehicleFields, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittedSuccessfully.current) return;

    const submitted: Vehicle = {
      id: vehicle?.id ?? crypto.randomUUID(),
      name: form.name.trim(),
      category: form.category.trim(),
      fuel: form.fuel.trim(),
      inspectionDate: form.inspectionDate,
      status: form.status as VehicleStatus,
      odometer: resolveVehicleOdometer(form.odometer, openedOdometer, vehicle?.odometer),
    };
    const validationError = validateVehicle(submitted);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (onSave(submitted)) submittedSuccessfully.current = true;
    else setError("車両情報を保存できませんでした。ページ上部のお知らせを確認してください。");
  }

  return (
    <form className="form-grid" onSubmit={submit}>
      <label className="field">
        <span>車両の呼び名</span>
        <input
          required
          maxLength={80}
          value={form.name}
          onChange={(event) => change("name", event.target.value)}
        />
      </label>
      <label className="field">
        <span>車両区分</span>
        <input
          required
          maxLength={80}
          value={form.category}
          onChange={(event) => change("category", event.target.value)}
        />
      </label>
      <label className="field">
        <span>燃料</span>
        <input
          required
          maxLength={80}
          value={form.fuel}
          onChange={(event) => change("fuel", event.target.value)}
        />
      </label>
      <label className="field">
        <span>現在のメーター（km）</span>
        <input
          required
          inputMode="numeric"
          pattern="[0-9]+"
          value={form.odometer}
          onChange={(event) => change("odometer", event.target.value)}
        />
      </label>
      <label className="field">
        <span>
          車検日 <Badge>任意</Badge>
        </span>
        <input
          type="date"
          value={form.inspectionDate}
          onChange={(event) => change("inspectionDate", event.target.value)}
        />
      </label>
      <label className="field">
        <span>状態</span>
        <select value={form.status} onChange={(event) => change("status", event.target.value)}>
          {Object.entries(vehicleStatuses).map(([status, label]) => (
            <option key={status} value={status}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p className="field-wide notice notice-error" role="alert">
          {error}
        </p>
      )}
      <div className="field-wide form-actions">
        <button className="button button-secondary" type="button" onClick={onCancel}>
          {vehicle ? "編集をやめる" : "登録をやめる"}
        </button>
        <button className="button button-primary" type="submit">
          {vehicle ? "変更を保存" : "車両を登録"}
        </button>
      </div>
    </form>
  );
}
