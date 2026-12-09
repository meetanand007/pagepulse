export type DatePreset = '7d' | '30d' | '90d' | 'month' | 'custom';

function formatKolkataYmd(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getPresetDateRange(preset: Exclude<DatePreset, 'custom'>): {
  from: string;
  to: string;
} {
  const now = new Date();
  const to = formatKolkataYmd(now);

  if (preset === 'month') {
    return { from: `${to.slice(0, 8)}01`, to };
  }

  const days = preset === '7d' ? 6 : preset === '30d' ? 29 : 89;
  const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return { from: formatKolkataYmd(start), to };
}

export function addDaysYmd(ymd: string, days: number): string {
  const ms = Date.parse(`${ymd}T00:00:00Z`) + days * 24 * 60 * 60 * 1000;
  return new Date(ms).toISOString().slice(0, 10);
}

export function todayKolkataYmd(): string {
  return formatKolkataYmd(new Date());
}
