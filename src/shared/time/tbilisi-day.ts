const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const TBILISI_OFFSET_MS = 4 * MS_PER_HOUR;

export function tbilisiDate(date: Date): string {
  return new Date(date.getTime() + TBILISI_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
}

export function endOfTbilisiDay(date: Date): Date {
  const day = Math.floor((date.getTime() + TBILISI_OFFSET_MS) / MS_PER_DAY);
  return new Date((day + 1) * MS_PER_DAY - TBILISI_OFFSET_MS - 1);
}
