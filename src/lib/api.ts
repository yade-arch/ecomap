// Every call the app makes to the backend lives here, so screens stay free of query details.
// Reads go straight to the database (protected by Row Level Security).
// Anything that creates reports, cleanups or points goes through the server function.
import { ApiError } from './errors';
import { sortByRank } from './leaderboard';
import { supabase } from './supabase';
import type {
  Access,
  AppNotification,
  AppRole,
  ChatMessage,
  CleanupSubmission,
  Department,
  MuniStats,
  LeaderboardEntry,
  Participant,
  Profile,
  Report,
  ReportEvent,
  Severity,
  StaffMember,
  SubmitResult,
} from './types';

const REPORT_COLUMNS =
  'id, reporter_id, photo_path, cleaned_photo_path, latitude, longitude, address, city, description, severity, ' +
  'ai_category, ai_analysis_status, ai_summary, ai_confidence, is_hazardous, report_status, created_at, cleaned_at, ' +
  'public_code, issue_group, issue_type, municipality_id, muni_status, department_id, assignee_id, due_at, resolution_photo_path, supports_count, ' +
  'reporter:profiles!pollution_reports_reporter_id_fkey(id, display_name, avatar_url)';

function fail(error: { message: string; code?: string } | null): void {
  if (error) throw new ApiError(error.message || error.code || 'unknown');
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------
let reportsVersion = 0;
/** Bumped after this phone changes something that shows on the map. */
export const getReportsVersion = () => reportsVersion;
const reportsChanged = () => {
  reportsVersion += 1;
};

export async function fetchReports(): Promise<Report[]> {
  const { data, error } = await supabase
    .from('pollution_reports')
    .select(REPORT_COLUMNS)
    .neq('report_status', 'rejected')
    .order('created_at', { ascending: false })
    .limit(300);
  fail(error);
  return (data ?? []) as unknown as Report[];
}

export async function fetchReport(id: string): Promise<Report | null> {
  const { data, error } = await supabase.from('pollution_reports').select(REPORT_COLUMNS).eq('id', id).maybeSingle();
  fail(error);
  return (data as unknown as Report) ?? null;
}

/** Attaches the wizard's extra photos to the reporter's just-saved report. */
export async function addReportPhotos(reportId: string, paths: string[]): Promise<void> {
  const { data, error } = await supabase.rpc('add_report_photos', { p_report_id: reportId, p_paths: paths });
  fail(error);
  const status = (data as { status?: string } | null)?.status;
  if (status !== 'saved') throw new ApiError(status ?? 'unknown');
}

export async function fetchExtraPhotos(reportId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('pollution_photos')
    .select('path')
    .eq('report_id', reportId)
    .eq('kind', 'evidence')
    .order('created_at', { ascending: true });
  fail(error);
  return (data ?? []).map((row) => row.path as string);
}

export async function fetchParticipants(reportId: string): Promise<Participant[]> {
  const { data, error } = await supabase
    .from('cleanup_participants')
    .select('user_id, joined_at, profile:profiles(id, display_name, avatar_url)')
    .eq('report_id', reportId)
    .order('joined_at', { ascending: true });
  fail(error);
  return (data ?? []) as unknown as Participant[];
}

export async function hasOpenSubmission(reportId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('cleanup_submissions')
    .select('id')
    .eq('report_id', reportId)
    .in('verification_status', ['pending', 'manual_review'])
    .limit(1);
  fail(error);
  return (data ?? []).length > 0;
}

/** A request that takes longer than this is given up, so the screen never hangs ("try again"). */
const SERVER_TIMEOUT_MS = 20_000;

async function callServer<T = SubmitResult>(body: Record<string, unknown>): Promise<T> {
  const started = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiError('network_error')), SERVER_TIMEOUT_MS);
  });
  // a photo check changes nothing on the map
  if (body.action !== 'check_photo') reportsChanged();
  const { data, error } = await Promise.race([supabase.functions.invoke('ecomap-api', { body }), late]).finally(() => clearTimeout(timer));
  console.log(`[timing] server ${String(body.action)}: ${Date.now() - started} ms`);
  if (error) {
    // Non-2xx answers carry a JSON body like { error: 'not_authenticated' }.
    let code = 'network_error';
    try {
      const response = (error as { context?: Response }).context;
      const payload = response && typeof response.json === 'function' ? await response.json() : null;
      if (payload && typeof payload.error === 'string') code = payload.error;
    } catch {
      // keep the default code
    }
    throw new ApiError(code);
  }
  return data as T;
}

/** AI check of one uploaded report photo, right after it was taken.
 *  status: accept | review | not_pollution | unclear | unavailable | rate_limited | ... */
export function checkPhoto(photoPath: string): Promise<{ status: string }> {
  return callServer<{ status: string }>({ action: 'check_photo', photo_path: photoPath });
}

export function submitReport(input: {
  photoPath: string;
  latitude: number;
  longitude: number;
  address: string | null;
  city: string | null;
  country: string | null;
  description: string | null;
  userSeverity: Severity | null;
  force?: boolean;
}): Promise<SubmitResult> {
  return callServer({
    action: 'submit_report',
    photo_path: input.photoPath,
    latitude: input.latitude,
    longitude: input.longitude,
    address: input.address,
    city: input.city,
    country: input.country,
    description: input.description,
    user_severity: input.userSeverity,
    force: input.force ?? false,
  });
}

export function submitCleanup(input: {
  reportId: string;
  photoPath: string;
  latitude: number;
  longitude: number;
}): Promise<SubmitResult> {
  return callServer({
    action: 'submit_cleanup',
    report_id: input.reportId,
    photo_path: input.photoPath,
    latitude: input.latitude,
    longitude: input.longitude,
  });
}

export function reanalyzePending(): Promise<SubmitResult & { checked?: number }> {
  return callServer({ action: 'reanalyze_pending' });
}

export async function joinCleanup(reportId: string): Promise<void> {
  const { error } = await supabase.rpc('join_cleanup', { p_report_id: reportId });
  fail(error);
}

export async function leaveCleanup(reportId: string): Promise<void> {
  const { error } = await supabase.rpc('leave_cleanup', { p_report_id: reportId });
  fail(error);
}

export async function flagReport(reportId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('content_reports')
    .insert({ reporter_id: userId, target_type: 'report', target_id: reportId, reason: 'flagged_in_app' });
  // 23505 = this user already flagged it: treat as success.
  if (error && error.code !== '23505') fail(error);
}

/** Report someone's chat message to the moderators. */
export async function flagMessage(messageId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('content_reports')
    .insert({ reporter_id: userId, target_type: 'chat_message', target_id: messageId, reason: 'flagged_in_chat' });
  if (error && error.code !== '23505') fail(error);
}

export interface BlockedUser {
  id: string;
  name: string | null;
}

/** People this user blocked: their messages are hidden from them. */
export async function fetchBlocked(userId: string): Promise<BlockedUser[]> {
  const { data, error } = await supabase
    .from('user_blocks')
    .select('blocked_id, blocked:profiles!user_blocks_blocked_id_fkey(display_name)')
    .eq('blocker_id', userId);
  fail(error);
  return ((data ?? []) as unknown as { blocked_id: string; blocked: { display_name: string | null } | null }[]).map((b) => ({
    id: b.blocked_id,
    name: b.blocked?.display_name ?? null,
  }));
}

export async function blockUser(blockedId: string, userId: string): Promise<void> {
  reportsChanged();
  const { error } = await supabase.from('user_blocks').insert({ blocker_id: userId, blocked_id: blockedId });
  if (error && error.code !== '23505') fail(error);
}

export async function unblockUser(blockedId: string, userId: string): Promise<void> {
  reportsChanged();
  const { error } = await supabase.from('user_blocks').delete().eq('blocker_id', userId).eq('blocked_id', blockedId);
  fail(error);
}

export interface ContentFlag {
  id: string;
  target_type: 'report' | 'chat_message' | 'user';
  target_id: string;
  created_at: string;
  /** the reported message, for chat messages */
  body: string | null;
}

/** Open content reports, for moderators. */
export async function fetchContentFlags(): Promise<ContentFlag[]> {
  const { data, error } = await supabase
    .from('content_reports')
    .select('id, target_type, target_id, created_at')
    .eq('status', 'open')
    .order('created_at', { ascending: true })
    .limit(100);
  fail(error);
  const flags = (data ?? []) as Omit<ContentFlag, 'body'>[];
  const ids = flags.filter((f) => f.target_type === 'chat_message').map((f) => f.target_id);
  const bodies = new Map<string, string>();
  if (ids.length) {
    const { data: msgs } = await supabase.from('chat_messages').select('id, body').in('id', ids);
    for (const m of (msgs ?? []) as { id: string; body: string }[]) bodies.set(m.id, m.body);
  }
  return flags.map((f) => ({ ...f, body: bodies.get(f.target_id) ?? null }));
}

/** Close a content report; `hide` also hides a reported chat message. */
export async function resolveContentFlag(id: string, hide: boolean): Promise<void> {
  reportsChanged();
  const { error } = await supabase.rpc('resolve_content_report', { p_id: id, p_hide: hide });
  fail(error);
}

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------
export async function fetchRoomId(reportId: string): Promise<string | null> {
  const { data, error } = await supabase.from('report_chat_rooms').select('id').eq('report_id', reportId).maybeSingle();
  fail(error);
  return data?.id ?? null;
}

export async function fetchMessages(roomId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('id, room_id, sender_id, body, created_at, sender:profiles!chat_messages_sender_id_fkey(id, display_name, avatar_url)')
    .eq('room_id', roomId)
    .order('created_at', { ascending: false })
    .limit(100);
  fail(error);
  return ((data ?? []) as unknown as ChatMessage[]).reverse();
}

export async function sendMessage(roomId: string, userId: string, body: string): Promise<void> {
  const { error } = await supabase.from('chat_messages').insert({ room_id: roomId, sender_id: userId, body });
  fail(error);
}

// ---------------------------------------------------------------------------
// Profile, roles, leaderboard
// ---------------------------------------------------------------------------
const PROFILE_COLUMNS =
  'id, display_name, avatar_url, country, city, preferred_language, total_points, reports_count, cleans_count, leaderboard_hidden';

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle();
  fail(error);
  return (data as Profile) ?? null;
}

export async function fetchAccess(): Promise<Access> {
  const { data, error } = await supabase.rpc('get_my_access');
  fail(error);
  return data as Access;
}

export async function updateProfile(
  userId: string,
  changes: Partial<Pick<Profile, 'display_name' | 'city' | 'country' | 'preferred_language' | 'leaderboard_hidden' | 'avatar_url'>>,
): Promise<void> {
  const { error } = await supabase.from('profiles').update(changes).eq('id', userId);
  fail(error);
}

export async function setMyRoles(roles: AppRole[]): Promise<void> {
  const { error } = await supabase.rpc('set_my_roles', { p_roles: roles });
  fail(error);
}

export async function fetchLeaderboard(city?: string | null, country?: string | null): Promise<LeaderboardEntry[]> {
  let query = supabase
    .from('profiles')
    .select('id, display_name, avatar_url, city, country, total_points, reports_count, cleans_count, created_at')
    .eq('leaderboard_hidden', false)
    .gt('total_points', 0);
  if (city) query = query.eq('city', city);
  else if (country) query = query.eq('country', country);
  // more rows than shown, so ties are ordered by the shared rule (see lib/leaderboard.ts) before cutting
  const { data, error } = await query.order('total_points', { ascending: false }).limit(100);
  fail(error);
  return sortByRank((data ?? []) as unknown as LeaderboardEntry[]).slice(0, 50);
}

export async function fetchMyRank(): Promise<number | null> {
  const { data, error } = await supabase.rpc('get_my_rank');
  fail(error);
  return typeof data === 'number' ? data : null;
}

// ---------------------------------------------------------------------------
// Moderation (the database refuses these for anyone who is not staff)
// ---------------------------------------------------------------------------
export async function fetchCleanupQueue(): Promise<CleanupSubmission[]> {
  const { data, error } = await supabase
    .from('cleanup_submissions')
    .select(
      'id, report_id, activist_id, verification_status, ai_confidence, ai_verification_result, distance_m, moderator_note, submitted_at, ' +
        'activist:profiles!cleanup_submissions_activist_id_fkey(id, display_name, avatar_url), ' +
        'after_photo:pollution_photos!cleanup_submissions_after_photo_id_fkey(path), ' +
        'report:pollution_reports(id, photo_path, severity, city, address, ai_category)',
    )
    .in('verification_status', ['pending', 'manual_review'])
    .order('submitted_at', { ascending: true })
    .limit(50);
  fail(error);
  return (data ?? []) as unknown as CleanupSubmission[];
}

export async function fetchReportQueue(): Promise<Report[]> {
  const { data, error } = await supabase
    .from('pollution_reports')
    .select(REPORT_COLUMNS)
    .or('report_status.eq.pending_review,and(ai_analysis_status.eq.needs_review,report_status.neq.rejected)')
    .order('created_at', { ascending: true })
    .limit(50);
  fail(error);
  return (data ?? []) as unknown as Report[];
}

export async function moderateCleanup(submissionId: string, approve: boolean): Promise<void> {
  reportsChanged();
  const { error } = await supabase.rpc('moderate_cleanup', { p_submission_id: submissionId, p_approve: approve, p_note: null });
  fail(error);
}

export async function moderateReport(reportId: string, action: 'approve' | 'reject'): Promise<void> {
  reportsChanged();
  const { error } = await supabase.rpc('moderate_report', { p_report_id: reportId, p_action: action, p_note: null });
  fail(error);
}

// ---------------------------------------------------------------------------
// EARTHCARE: categories, supports, timeline, notifications, account
// ---------------------------------------------------------------------------
/** Roads, parks and storm damage: no pollution AI, the reporter's severity is used. */
export async function submitIssue(input: {
  photoPath: string;
  latitude: number;
  longitude: number;
  address: string | null;
  city: string | null;
  country: string | null;
  description: string | null;
  userSeverity: Severity | null;
  issueGroup: string;
  issueType: string | null;
  force?: boolean;
}): Promise<SubmitResult> {
  // Parameter names must match public.submit_issue exactly: PostgREST picks the function by its
  // argument names, so an extra key makes the call fail with "function not found" (PGRST202).
  // "force" is only sent when set ("report anyway").
  reportsChanged();
  const { data, error } = await supabase.rpc('submit_issue', {
    p_photo_path: input.photoPath,
    p_latitude: input.latitude,
    p_longitude: input.longitude,
    p_address: input.address,
    p_city: input.city,
    p_country: input.country,
    p_description: input.description,
    p_user_severity: input.userSeverity,
    p_issue_group: input.issueGroup,
    p_issue_type: input.issueType,
    ...(input.force ? { p_force: true } : {}),
  });
  fail(error);
  return data as SubmitResult;
}

export async function setReportCategory(reportId: string, group: string, type: string | null): Promise<void> {
  reportsChanged();
  const { error } = await supabase.rpc('set_report_category', { p_report_id: reportId, p_issue_group: group, p_issue_type: type });
  fail(error);
}

export async function supportReport(reportId: string): Promise<number> {
  const { data, error } = await supabase.rpc('support_report', { p_report_id: reportId });
  fail(error);
  return (data as { supports: number })?.supports ?? 0;
}

export async function hasSupported(reportId: string, userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('report_supports').select('report_id').eq('report_id', reportId).eq('user_id', userId).limit(1);
  fail(error);
  return (data ?? []).length > 0;
}

export async function fetchEvents(reportId: string): Promise<ReportEvent[]> {
  const { data, error } = await supabase
    .from('report_events')
    .select('id, action, from_status, to_status, note, is_internal, created_at, actor:profiles!report_events_actor_id_fkey(id, display_name, avatar_url)')
    .eq('report_id', reportId)
    .order('created_at', { ascending: true })
    .limit(100);
  fail(error);
  return (data ?? []) as unknown as ReportEvent[];
}

export async function fetchNotifications(): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, type, report_id, data, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(100);
  fail(error);
  return (data ?? []) as AppNotification[];
}

export async function countUnread(): Promise<number> {
  const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
  fail(error);
  return count ?? 0;
}

/** Marks one of the user's own notifications as read (the database only lets people touch their own). */
export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).is('read_at', null);
  fail(error);
}

export async function markNotificationsRead(): Promise<void> {
  const { error } = await supabase.rpc('mark_notifications_read');
  fail(error);
}

export async function deleteMyAccount(): Promise<void> {
  reportsChanged();
  const { error } = await supabase.rpc('delete_my_account');
  fail(error);
}

// ---------------------------------------------------------------------------
// Municipality panel (the database checks the caller's municipality and role)
// ---------------------------------------------------------------------------
export async function fetchMuniReports(
  filter: 'open' | 'mine' | 'closed' | 'all',
  userId: string | null,
  city?: string | null,
): Promise<Report[]> {
  let query = supabase.from('pollution_reports').select(REPORT_COLUMNS).not('municipality_id', 'is', null);
  if (filter === 'open') query = query.in('muni_status', ['submitted', 'accepted', 'assigned', 'in_progress', 'resolved', 'reopened']);
  if (filter === 'closed') query = query.in('muni_status', ['verified', 'rejected', 'duplicate']);
  if (filter === 'mine' && userId) query = query.eq('assignee_id', userId);
  if (city) query = query.eq('city', city);
  const { data, error } = await query.order('created_at', { ascending: false }).limit(300);
  fail(error);
  return (data ?? []) as unknown as Report[];
}

export async function fetchMuniStats(): Promise<MuniStats> {
  const { data, error } = await supabase.rpc('muni_stats');
  fail(error);
  return data as MuniStats;
}

export async function fetchDepartments(municipalityId: string): Promise<Department[]> {
  const { data, error } = await supabase
    .from('departments')
    .select('id, municipality_id, name, issue_groups')
    .eq('municipality_id', municipalityId)
    .eq('active', true)
    .order('name');
  fail(error);
  return (data ?? []) as Department[];
}

export async function fetchStaff(municipalityId: string): Promise<StaffMember[]> {
  const { data, error } = await supabase
    .from('municipal_users')
    .select('user_id, role, profile:profiles!municipal_users_user_id_fkey(id, display_name, avatar_url)')
    .eq('municipality_id', municipalityId);
  fail(error);
  return (data ?? []) as unknown as StaffMember[];
}

export async function muniUpdate(
  reportId: string,
  action: 'accept' | 'assign' | 'start' | 'reject' | 'duplicate' | 'reopen' | 'note',
  extra: { note?: string | null; departmentId?: string | null; assigneeId?: string | null; dueAt?: string | null } = {},
): Promise<void> {
  reportsChanged();
  const { error } = await supabase.rpc('muni_update', {
    p_report_id: reportId,
    p_action: action,
    p_note: extra.note ?? null,
    p_department_id: extra.departmentId ?? null,
    p_assignee_id: extra.assigneeId ?? null,
    p_due_at: extra.dueAt ?? null,
  });
  fail(error);
}

export async function muniResolve(reportId: string, photoPath: string, note: string | null): Promise<void> {
  reportsChanged();
  const { error } = await supabase.rpc('muni_resolve', { p_report_id: reportId, p_photo_path: photoPath, p_note: note });
  fail(error);
}

export async function muniVerify(reportId: string, approve: boolean, note: string | null): Promise<void> {
  reportsChanged();
  const { error } = await supabase.rpc('muni_verify', { p_report_id: reportId, p_approve: approve, p_note: note });
  fail(error);
}

/** Short "about me" text. Separate from the main profile query so the app keeps working before
 *  the bio column exists (returns null then). */
export async function fetchBio(userId: string): Promise<string | null> {
  const { data, error } = await supabase.from('profiles').select('bio').eq('id', userId).maybeSingle();
  if (error) return null;
  return (data as { bio?: string | null } | null)?.bio ?? null;
}

export async function saveBio(userId: string, bio: string): Promise<void> {
  const { error } = await supabase.from('profiles').update({ bio: bio.trim() || null } as never).eq('id', userId);
  fail(error);
}
