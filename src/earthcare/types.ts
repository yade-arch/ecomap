// Rows and RPC answers of the EARTHCARE points system (see migration 20261125090100).

export type PointsOperation = 'add' | 'subtract' | 'set';

export type LedgerType =
  | 'report_reward'
  | 'cleanup_reward'
  | 'adjustment'
  | 'reversal'
  | 'municipal_adjustment'
  | 'municipal_set'
  | 'reward_redeem'
  | 'world_level_reward';

export interface LedgerEntry {
  id: string;
  user_id: string | null;
  transaction_type: LedgerType;
  points: number;
  reason: string | null;
  created_at: string;
}

export interface AuditEntry {
  id: number;
  actor_id: string | null;
  target_user_id: string | null;
  transaction_id: string | null;
  operation: PointsOperation;
  previous_points: number;
  delta: number;
  new_points: number;
  reason: string;
  created_at: string;
}

export interface Reward {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  partner: string;
  cost: number;
  icon: 'tea' | 'bicycle' | 'cafe' | 'car' | 'bread' | string;
  accent: string;
  sort_order: number;
  valid_minutes: number;
}

/** issued = still live; an unread code becomes expired after 90 seconds */
export type RewardQrStatus = 'issued' | 'used' | 'expired' | 'cancelled';

/** A live reward QR code. The payload is only ever sent while the code can still be used. */
export interface RewardQr {
  id: string;
  payload: string;
  reward_title: string;
  reward_icon: string;
  points_spent: number;
  created_at: string;
  expires_at: string;
  /** the same end time on this phone's clock (ms); see api.ts */
  endsAt: number;
}

export interface RewardQrAllowance {
  monthly_limit: number;
  used: number;
  remaining: number;
  active: RewardQr | null;
}

export interface RewardQrHistoryItem {
  id: string;
  reward_title: string;
  reward_icon: string;
  points_spent: number;
  status: RewardQrStatus;
  created_at: string;
  used_at: string | null;
}

export interface RewardQrScan {
  accepted: boolean;
  status: 'used' | 'already_used' | 'expired' | 'cancelled' | 'invalid';
  reward_title?: string | null;
  user_name?: string | null;
  created_at?: string;
  used_at?: string | null;
}

export type RewardQrPeriod = 'day' | 'month' | 'all';

export interface RewardQrStats {
  created: number;
  used: number;
  expired: number;
  active: number;
  points: number;
}

export interface RewardQrUser {
  user_id: string;
  display_name: string;
  city: string | null;
  created: number;
  used: number;
  expired: number;
  last_at: string;
}

export interface RewardQrLogEntry extends RewardQrHistoryItem {
  user_id: string | null;
  user_name: string | null;
  used_by_name: string | null;
}

export interface EcSummary {
  total_points: number;
  /** every EcoPuan earned so far (older servers do not send it) */
  lifetime_points?: number;
  rank: number | null;
  contributions: number;
  waste_kg: number;
  rewards_used: number;
}

export interface Citizen {
  id: string;
  display_name: string;
  avatar_url: string | null;
  city: string | null;
  total_points: number;
  reports_count: number;
  cleans_count: number;
  last_change_at: string | null;
  created_at: string;
}

export interface AdjustResult {
  status: 'ok';
  audit_id: number;
  transaction_id: string | null;
  previous_points: number;
  delta: number;
  new_points: number;
}
