// EARTHCARE is a Marmaris (Turkish) module, so its copy is Turkish.
import type { LedgerType, PointsOperation, RewardQrStatus } from './types';

const ERRORS: Record<string, string> = {
  not_authenticated: 'Önce giriş yap.',
  not_allowed: 'Bu işlemi yapmaya iznin yok.',
  cannot_adjust_own_points: 'Kendi puanını değiştiremezsin.',
  invalid_operation: 'Geçersiz işlem türü.',
  invalid_amount: 'Geçerli bir puan miktarı yaz.',
  reason_required: 'Kısaca bir sebep yaz.',
  user_not_found: 'Kullanıcı bulunamadı.',
  insufficient_points: 'Bunun için yeterli EcoPuanın yok.',
  reward_not_found: 'Bu ödül artık alınamıyor.',
  monthly_limit_reached: 'Aylık maksimum 15 QR kod kullanım limitinize ulaştınız. Yeni ayda tekrar kullanabilirsiniz.',
  active_code_exists: 'Zaten geçerli bir QR kodun var. Önce onu kullan ya da süresinin dolmasını bekle.',
  rate_limited: 'Çok fazla deneme oldu. Biraz sonra tekrar dene.',
  banned: 'Hesabın bu işlem için engellendi.',
  too_far: 'Bildirimin olduğu yere çok uzaksın.',
  activist_role_required: 'Katkı göndermek için profilinden Aktivist rolünü aç.',
  observer_role_required: 'Bildirim göndermek için profilinden Gözlemci rolünü aç.',
  photo_missing: 'Fotoğraf yüklenemedi. Tekrar dene.',
  network_error: 'İnternet bağlantın yok gibi. Kontrol edip tekrar dene.',
  camera_denied: 'Kamera izni kapalı. Ayarlardan açabilirsin.',
  invalid_reward: 'Çarpan 1,5 ile 5 arasında, sabit bonus 5 ile 500 EC arasında olmalı.',
  invalid_duration: 'Süre 1 ile 168 saat arasında olmalı.',
  drop_not_active: 'Bu bölge zaten sona ermiş.',
  invalid_bike_code: 'Geçerli bir bisiklet numarası yaz (ör. MRM-042).',
  ride_not_active: 'Bu sürüş artık aktif değil.',
  invalid_steps: 'Adım sayısı okunamadı.',
};

export function ecErrorText(error: unknown): string {
  const e = (error ?? {}) as { code?: unknown; message?: unknown; sqlState?: unknown };
  const keys = [e.code, e.message, e.sqlState].filter((x): x is string => typeof x === 'string');
  for (const k of keys) if (ERRORS[k]) return ERRORS[k];
  if (e.sqlState === '42501') return ERRORS.not_allowed;
  const text = keys.join(' ').toLowerCase();
  if (text.includes('network') || text.includes('failed to fetch')) return ERRORS.network_error;
  if (
    text.includes('does not exist') ||
    text.includes('could not find the function') ||
    text.includes('could not find the table') ||
    text.includes('pgrst202') ||
    text.includes('pgrst205')
  )
    return 'EcoPuan şu an açılamıyor. Biraz sonra tekrar dene.';
  return 'Bir şeyler ters gitti. Tekrar dene.';
}

export const OPERATION_LABEL: Record<PointsOperation, string> = {
  add: 'Puan Ekle',
  subtract: 'Puan Düş',
  set: 'Değer Ata',
};

export const LEDGER_LABEL: Record<LedgerType, string> = {
  report_reward: 'Çevresel bildirim ödülü',
  cleanup_reward: 'Temizlik katkısı ödülü',
  adjustment: 'Puan düzeltmesi',
  reversal: 'Puan iadesi / iptal',
  municipal_adjustment: 'Yetkili puan işlemi',
  municipal_set: 'Yetkili puan ataması',
  reward_redeem: 'Ödül kodu',
  world_level_reward: 'Dünyam seviye ödülü',
};

export const QR_STATUS_LABEL: Record<RewardQrStatus, string> = {
  issued: 'Geçerli',
  used: 'Kullanıldı',
  expired: 'Süresi Doldu',
  cancelled: 'İptal Edildi',
};

/** Ready-made reasons for the admin editor (free text is also allowed). */
export const REASON_PRESETS = [
  'Geri dönüşüm katkısı',
  'Etkinlik katılımı',
  'Sahil temizliği',
  'Ağaçlandırma gönüllülüğü',
  'Hatalı kayıt düzeltmesi',
] as const;

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return 'şimdi';
  if (min < 60) return `${min} dk önce`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} sa önce`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} gün önce`;
  return new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** 29.12.2026 - 14:32:10 */
export function exactDateTime(iso: string): string {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} - ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}
