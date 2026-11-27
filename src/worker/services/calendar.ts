export function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

export function daysRemaining(date: string | null, asOf: string) {
  if (date === null) return null;
  return (Date.parse(date + "T00:00:00Z") - Date.parse(asOf + "T00:00:00Z")) / 86_400_000;
}

export function urgency(days: number | null) {
  if (days === null) return "unknown";
  if (days < 0) return "overdue";
  if (days === 0) return "due_today";
  if (days <= 7) return "urgent";
  if (days <= 30) return "upcoming";
  return "later";
}
