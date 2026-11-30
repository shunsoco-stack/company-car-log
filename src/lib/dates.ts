import type { DateRange } from "./types";

const minuteMilliseconds = 60_000;

const japanOffsetMinutes = 9 * 60;

export function toJstDateTime(instant: Date): string {
  const japaneseTime = new Date(instant.getTime() + japanOffsetMinutes * minuteMilliseconds);
  return japaneseTime.toISOString().slice(0, 16);
}

export function toJstDate(instant: Date): string {
  return toJstDateTime(instant).slice(0, 10);
}

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) {
    return false;
  }

  const instant = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(instant.getTime()) && instant.toISOString().slice(0, 10) === value;
}

export function isDateTime(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) &&
    isDate(value.slice(0, 10))
  );
}

export function addDays(date: string, days: number): string {
  const calendar = new Date(`${date}T00:00:00Z`);
  calendar.setUTCDate(calendar.getUTCDate() + days);
  return calendar.toISOString().slice(0, 10);
}

export function addMinutes(dateTime: string, minutes: number): string {
  const calendar = new Date(`${dateTime}:00Z`);
  return new Date(calendar.getTime() + minutes * minuteMilliseconds).toISOString().slice(0, 16);
}

export function weekRange(date: string): DateRange {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  const start = addDays(date, -daysSinceMonday);
  return { start, end: addDays(start, 6) };
}

export function monthRange(date: string): DateRange {
  const start = `${date.slice(0, 7)}-01`;
  const calendar = new Date(`${start}T00:00:00Z`);
  calendar.setUTCMonth(calendar.getUTCMonth() + 1, 0);
  return { start, end: calendar.toISOString().slice(0, 10) };
}

export function formatDate(date: string): string {
  return date.slice(0, 10);
}

export function formatDateTime(dateTime: string): string {
  return dateTime.replace("T", " ");
}
