// The two calls to the Expo push service, with per error code counting.
// Docs: https://docs.expo.dev/push-notifications/sending-notifications/

const SEND_URL = "https://exp.host/--/api/v2/push/send";
const RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";

export interface Outcome {
  success: number;
  failed: number;
  /** error code -> number of devices, e.g. { DeviceNotRegistered: 2, InvalidCredentials: 1 } */
  errors: Record<string, number>;
  /** tokens that can never receive again */
  dead: string[];
}

interface Result {
  status?: string;
  message?: string;
  details?: { error?: string };
}

export interface Deps {
  fetch: typeof fetch;
  accessToken?: string;
  retryMs?: number;
}

const empty = (): Outcome => ({ success: 0, failed: 0, errors: {}, dead: [] });

function count(out: Outcome, result: Result | undefined, token: string) {
  if (result?.status === "ok") {
    out.success++;
    return;
  }
  const code = result?.details?.error ?? "Unknown";
  out.failed++;
  out.errors[code] = (out.errors[code] ?? 0) + 1;
  if (code === "DeviceNotRegistered") out.dead.push(token);
  else console.warn(`[push] ${code}: ${result?.message ?? "no message"}`);
}

/** POST with one retry for network errors, 429 and 5xx. Returns the parsed body, or an error code. */
async function post(url: string, body: unknown, deps: Deps): Promise<{ data?: unknown; code?: string }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (deps.accessToken) headers.Authorization = `Bearer ${deps.accessToken}`;
  let code = "Network";
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, deps.retryMs ?? 1500));
    try {
      const res = await deps.fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
      if (res.ok) return { data: (await res.json())?.data };
      code = `HTTP_${res.status}`;
      console.error(`[push] ${code} ${(await res.text()).slice(0, 300)}`);
      if (res.status < 500 && res.status !== 429) break;
    } catch (e) {
      code = "Network";
      console.error(`[push] request failed: ${e instanceof Error ? e.message : e}`);
    }
  }
  return { code };
}

export async function sendMessages(messages: { to: string }[], deps: Deps) {
  const out = { ...empty(), tickets: [] as { ticket_id: string; token: string }[] };
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    const { data, code } = await post(SEND_URL, batch, deps);
    batch.forEach((message, k) => {
      const ticket = code ? { details: { error: code } } : (data as (Result & { id?: string })[] | undefined)?.[k];
      count(out, ticket, message.to);
      const id = (ticket as { id?: string } | undefined)?.id;
      if (id) out.tickets.push({ ticket_id: id, token: message.to });
    });
  }
  return out;
}

/** A ticket only means "Expo accepted it"; the receipt says whether Google/Apple did. */
export async function checkReceipts(tickets: { ticket_id: string; token: string }[], deps: Deps) {
  const out = { ...empty(), checked: [] as string[] };
  for (let i = 0; i < tickets.length; i += 300) {
    const batch = tickets.slice(i, i + 300);
    const { data } = await post(RECEIPTS_URL, { ids: batch.map((t) => t.ticket_id) }, deps);
    for (const ticket of batch) {
      const receipt = (data as Record<string, Result> | undefined)?.[ticket.ticket_id];
      if (!receipt) continue; // not ready yet, asked again next time
      count(out, receipt, ticket.token);
      out.checked.push(ticket.ticket_id);
    }
  }
  return out;
}
