// All date/time math here stays in LOCAL calendar components on purpose.
// Earlier version round-tripped through Date.toISOString(), which converts
// to UTC — for any timezone ahead of UTC (e.g. IST, UTC+5:30) that silently
// shifted "today"/"tomorrow" back by a day. Never reintroduce toISOString()
// for date-only values here.

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

function toISO(y: number, m: number, d: number): string {
  return `${y.toString().padStart(4, "0")}-${pad(m + 1)}-${pad(d)}`;
}

export function todayISO(): string {
  const d = new Date();
  return toISO(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d); // constructed in local time, no UTC involved
  dt.setDate(dt.getDate() + days);
  return toISO(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

export function formatDateDisplay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function isPastDate(iso: string): boolean {
  return iso < todayISO();
}

// ---- Time of day, stored as "HH:MM" (24-hour, local) ----

export function defaultStartTime(): string {
  return "09:00";
}

// Live current time, "HH:MM" local — used so booking defaults to "right now"
// instead of an arbitrary fixed hour (important for urgent care requests).
export function nowTime(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function addMinutesToTime(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  let total = (h * 60 + m + minutes) % (24 * 60);
  if (total < 0) total += 24 * 60;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

export function formatTimeDisplay(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${pad(m)} ${period}`;
}

// ---- Duration -> hours, and start + duration -> end date/time ----

export const DURATION_HOURS_PER_UNIT: Record<string, number> = {
  Hours: 1,
  Days: 24,
  Weeks: 24 * 7,
  Months: 24 * 30,
};

// Shortest care booking a customer can place, in hours.
export const MIN_BOOKING_HOURS = 4;

// Smallest whole number of the chosen unit that still meets MIN_BOOKING_HOURS
// (Hours -> 4, Days/Weeks/Months -> 1).
export function minDurationValue(durationType: string): number {
  const hoursPerUnit = DURATION_HOURS_PER_UNIT[durationType] ?? 1;
  return Math.ceil(MIN_BOOKING_HOURS / hoursPerUnit);
}

export function computeEndDateTime(
  startDate: string,
  startTime: string,
  durationType: string,
  durationValue: string,
  extraHours = 0,
): { endDate: string; endTime: string } {
  const hoursPerUnit = DURATION_HOURS_PER_UNIT[durationType] ?? 1;
  const units = parseFloat(durationValue) || 0;
  const totalMinutes = Math.round((hoursPerUnit * units + extraHours) * 60);

  const [y, m, d] = startDate.split("-").map(Number);
  const [h, min] = startTime.split(":").map(Number);
  const start = new Date(y, m - 1, d, h, min); // local
  const end = new Date(start.getTime() + totalMinutes * 60000);

  return {
    endDate: toISO(end.getFullYear(), end.getMonth(), end.getDate()),
    endTime: `${pad(end.getHours())}:${pad(end.getMinutes())}`,
  };
}
