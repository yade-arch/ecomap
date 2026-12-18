// Turns a stored notification (type + data) into a sentence in the user's language.
// Shared by the notifications page and the live banner, so both always say the same thing.
import type { StringKey, Translate } from '@/i18n';
import type { AppNotification } from '@/lib/types';

const str = (n: AppNotification, key: string): string => {
  const value = n.data?.[key];
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
};

/** "garbage" -> "Çöp": an issue type, or an AI category, whichever the app knows. */
function kindLabel(kind: string, t: Translate): string {
  for (const prefix of ['issue', 'category']) {
    const key = `${prefix}.${kind}` as StringKey;
    const value = t(key);
    if (value !== key) return value;
  }
  return t('group.environment');
}

export function notificationText(n: AppNotification, t: Translate): string {
  const code = str(n, 'code');
  if (n.type === 'report_status') {
    const status = typeof n.data?.muni_status === 'string' ? t(`muni.${n.data.muni_status}` as StringKey) : '';
    return t('notif.report_status', { c: code, s: status });
  }
  if (n.type === 'new_report') {
    const params = { u: str(n, 'reporter') || 'EarthCare', p: str(n, 'place'), k: kindLabel(str(n, 'kind') || 'other', t) };
    return t(params.p ? 'notif.new_report' : 'notif.new_report_noplace', params);
  }
  if (n.type === 'system' && n.data?.kind === 'world_reward') return t('notif.world_reward', { l: str(n, 'level'), p: str(n, 'points') });
  if (n.type === 'mystery_drop') return t('notif.mystery_drop', { l: str(n, 'label'), t: str(n, 'title') });
  if (n.type === 'points_adjusted') {
    const delta = Number(n.data?.delta ?? 0);
    return t('notif.points_adjusted', { d: `${delta > 0 ? '+' : ''}${delta}`, r: str(n, 'reason') });
  }
  const key = `notif.${n.type}` as StringKey;
  const value = t(key, { c: code });
  // Unknown type -> generic text instead of a raw key.
  return value === key ? t('notif.generic') : value;
}
