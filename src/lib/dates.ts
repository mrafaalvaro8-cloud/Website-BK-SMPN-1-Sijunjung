// Local calendar date as YYYY-MM-DD (avoids the UTC off-by-a-day that toISOString gives in WIB).
export function todayLocalISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}
