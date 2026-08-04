export function sanitizeDatePosted(datePosted: Date | null | undefined, discoveredAt: Date, now: Date) {
  if (!datePosted || Number.isNaN(datePosted.getTime())) return null;
  const oneHourMs = 60 * 60 * 1_000;
  const eighteenMonthsMs = 548 * 86_400_000;
  if (datePosted.getTime() > discoveredAt.getTime() + oneHourMs) return null;
  if (datePosted.getTime() > now.getTime() + oneHourMs) return null;
  if (datePosted.getTime() < discoveredAt.getTime() - eighteenMonthsMs) return null;
  return datePosted;
}
