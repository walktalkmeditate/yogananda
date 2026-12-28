const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MS_PER_DAY = 86_400_000;

const key = (month: number, day: number): string =>
  `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

export function allDays(): string[] {
  return DAYS_IN_MONTH.flatMap((count, month) =>
    Array.from({ length: count }, (_, day) => key(month + 1, day + 1)),
  );
}

export function dayKey(date: Date): string {
  return key(date.getMonth() + 1, date.getDate());
}

export function dayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
}
