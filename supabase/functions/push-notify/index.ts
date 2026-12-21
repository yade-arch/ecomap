// Sends the phone push for new rows of public.notifications.
// Called by the database (pg_net) with { notification_ids: [...] }; { report_id } is the older form.
// It needs no caller secret: it only sends rows the database itself created in the last hour, and
// claims each one (pushed_at) so it can never be sent twice.
// Deploy with verify_jwt = false. Optional secret EXPO_ACCESS_TOKEN (Expo "enhanced push security").
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

import { checkReceipts, sendMessages } from "./expo.ts";
import { buildMessage, type NotificationRow } from "./render.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_IDS = 500;
const CHUNK = 150; // ids per query, to keep the request URL short

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function secretKey(): string {
  try {
    const key = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "")?.default;
    if (typeof key === "string" && key) return key;
  } catch {
    // fall through to the legacy variable
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const chunks = <T>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const input = await req.json().catch(() => null);
  const reportId = typeof input?.report_id === "string" && UUID_RE.test(input.report_id) ? input.report_id : null;
  const ids: string[] = Array.isArray(input?.notification_ids)
    ? input.notification_ids.filter((x: unknown) => typeof x === "string" && UUID_RE.test(x)).slice(0, MAX_IDS)
    : [];
  if (!reportId && !ids.length) return json({ error: "invalid_request" }, 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const deps = { fetch, accessToken: Deno.env.get("EXPO_ACCESS_TOKEN") };
  const removeDead = async (dead: string[]) => {
    for (const part of chunks(dead, 50)) {
      const { error } = await admin.from("push_tokens").delete().in("token", part);
      if (error) console.error(`[push] could not remove old tokens: ${error.message}`);
    }
  };

  // claim the rows
  const now = new Date().toISOString();
  const recent = new Date(Date.now() - 3_600_000).toISOString();
  const claim = () =>
    admin.from("notifications").update({ pushed_at: now }).is("pushed_at", null).gt("created_at", recent);
  const rows: NotificationRow[] = [];
  const queries = reportId
    ? [claim().eq("report_id", reportId).eq("type", "new_report")]
    : chunks(ids, CHUNK).map((part) => claim().in("id", part));
  for (const query of queries) {
    const { data, error } = await query.select("id, user_id, type, report_id, data");
    if (error) {
      console.error(`[push] could not read notifications: ${error.message}`);
      return json({ error: error.message }, 500);
    }
    rows.push(...((data ?? []) as NotificationRow[]));
  }

  // every device of every recipient
  const users = [...new Set(rows.map((r) => r.user_id))];
  const devices = new Map<string, string[]>();
  const languages = new Map<string, string>();
  for (const part of chunks(users, CHUNK)) {
    const [t, p] = await Promise.all([
      admin.from("push_tokens").select("token, user_id").in("user_id", part),
      admin.from("profiles").select("id, preferred_language").in("id", part),
    ]);
    if (t.error) console.error(`[push] could not read tokens: ${t.error.message}`);
    if (p.error) console.error(`[push] could not read languages: ${p.error.message}`);
    for (const row of t.data ?? []) devices.set(row.user_id, [...(devices.get(row.user_id) ?? []), row.token]);
    for (const row of p.data ?? []) languages.set(row.id, row.preferred_language);
  }

  const messages = rows.flatMap((row) => (devices.get(row.user_id) ?? []).map((token) => buildMessage(row, token, languages.get(row.user_id) ?? "tr")));
  const sent = await sendMessages(messages, deps);
  await removeDead(sent.dead);
  console.log(
    `[push] send: notifications=${rows.length} users_without_device=${users.length - devices.size} tokens=${messages.length} success=${sent.success} failure=${sent.failed} errors=${JSON.stringify(sent.errors)} removed=${sent.dead.length}`,
  );

  // results of earlier sends (Google/Apple answer a few minutes later)
  if (sent.tickets.length) {
    const { error } = await admin.from("push_tickets").insert(sent.tickets);
    if (error) console.warn(`[push] tickets not saved: ${error.message}`);
  }
  const { data: older, error: olderError } = await admin.from("push_tickets").select("ticket_id, token")
    .lt("created_at", new Date(Date.now() - 15 * 60_000).toISOString()).order("created_at").limit(900);
  if (olderError) console.warn(`[push] tickets not read: ${olderError.message}`);
  if (older?.length) {
    const receipts = await checkReceipts(older, deps);
    await removeDead(receipts.dead);
    for (const part of chunks(receipts.checked, CHUNK)) await admin.from("push_tickets").delete().in("ticket_id", part);
    console.log(
      `[push] receipts: checked=${receipts.checked.length} success=${receipts.success} failure=${receipts.failed} errors=${JSON.stringify(receipts.errors)} removed=${receipts.dead.length}`,
    );
  }
  // Expo forgets receipts after a day
  await admin.from("push_tickets").delete().lt("created_at", new Date(Date.now() - 24 * 3_600_000).toISOString());

  return json({ notifications: rows.length, tokens: messages.length, success: sent.success, failure: sent.failed, errors: sent.errors, removed: sent.dead.length });
});
