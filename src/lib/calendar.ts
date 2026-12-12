import type { SimCalendarDate } from "./types";

const MONTH_NAMES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const MONTH_SHORT_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export const DAYS_PER_SIM_MONTH = 30;

export function formatSimDate(date: SimCalendarDate): string {
  const m = MONTH_SHORT_PT[(date.month - 1) % 12] ?? "Jan";
  return `${String(date.day).padStart(2, "0")} ${m} ${date.year}`;
}

export function formatSimMonthYear(year: number, month: number): string {
  const m = MONTH_NAMES_PT[(month - 1) % 12] ?? "Janeiro";
  return `${m} ${year}`;
}

export function advanceSimDay(date: SimCalendarDate): {
  nextDate: SimCalendarDate;
  reachedMonthEnd: boolean;
} {
  if (date.day >= DAYS_PER_SIM_MONTH) {
    return {
      nextDate: { ...date, day: DAYS_PER_SIM_MONTH },
      reachedMonthEnd: true,
    };
  }
  const nextDay = date.day + 1;
  return {
    nextDate: { year: date.year, month: date.month, day: nextDay },
    reachedMonthEnd: nextDay >= DAYS_PER_SIM_MONTH,
  };
}

export function startNextSimMonth(date: SimCalendarDate): SimCalendarDate {
  if (date.month >= 12) {
    return { year: date.year + 1, month: 1, day: 1 };
  }
  return { year: date.year, month: date.month + 1, day: 1 };
}

export function simDateToOrdinal(date: SimCalendarDate): number {
  return date.year * 360 + (date.month - 1) * 30 + (date.day - 1);
}

export function simOrdinalToDate(ordinal: number): SimCalendarDate {
  const year = Math.floor(ordinal / 360);
  const rest = ordinal - year * 360;
  const month = Math.floor(rest / 30) + 1;
  const day = (rest % 30) + 1;
  return { year, month, day };
}

export function addSimDays(date: SimCalendarDate, days: number): SimCalendarDate {
  return simOrdinalToDate(simDateToOrdinal(date) + Math.max(0, Math.round(days)));
}
