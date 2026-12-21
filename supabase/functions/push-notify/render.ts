// Turns a stored notification (type + data) into the phone push. The sentences follow
// src/earthcare/notification-text.ts (tests/push.test.mjs checks that they stay equal).
import { TEXTS } from "./texts.ts";

export const CHANNEL_ID = "alerts"; // must match PUSH_CHANNEL_ID in src/earthcare/push.ts

export interface NotificationRow {
  id: string;
  user_id: string;
  type: string;
  report_id: string | null;
  data: Record<string, unknown> | null;
}

const NEW_REPORT_TITLE: Record<string, string> = {
  tr: "Yeni kirlilik bildirimi",
  en: "New pollution report",
  de: "Neue Verschmutzungsmeldung",
  fr: "Nouveau signalement",
  es: "Nuevo aviso de contaminación",
  it: "Nuova segnalazione",
  ru: "Новое сообщение о загрязнении",
  ar: "بلاغ تلوث جديد",
};

export function bodyText(n: Pick<NotificationRow, "type" | "data">, language: string): string {
  const dictionary = TEXTS[language] ?? TEXTS.en;
  const t = (key: string, params: Record<string, string> = {}) =>
    (dictionary[key] ?? key).replace(/\{(\w+)\}/g, (all, name) => params[name] ?? all);
  const str = (key: string) => {
    const value = n.data?.[key];
    return typeof value === "string" || typeof value === "number" ? String(value) : "";
  };

  const code = str("code");
  if (n.type === "report_status") {
    const status = str("muni_status") ? t(`muni.${str("muni_status")}`) : "";
    return t("notif.report_status", { c: code, s: status });
  }
  if (n.type === "new_report") {
    const kind = str("kind") || "other";
    const known = ["issue", "category"].map((p) => `${p}.${kind}`).find((key) => key in dictionary);
    const place = str("place");
    return t(place ? "notif.new_report" : "notif.new_report_noplace", {
      u: str("reporter") || "EarthCare",
      p: place,
      k: t(known ?? "group.environment"),
    });
  }
  if (n.type === "system" && n.data?.kind === "world_reward") return t("notif.world_reward", { l: str("level"), p: str("points") });
  if (n.type === "mystery_drop") return t("notif.mystery_drop", { l: str("label"), t: str("title") });
  if (n.type === "points_adjusted") {
    const delta = Number(n.data?.delta ?? 0);
    return t("notif.points_adjusted", { d: `${delta > 0 ? "+" : ""}${delta}`, r: str("reason") });
  }
  const key = `notif.${n.type}`;
  return key in dictionary ? t(key, { c: code }) : t("notif.generic");
}

export function buildMessage(n: NotificationRow, token: string, language: string) {
  const lang = TEXTS[language] ? language : "en";
  return {
    to: token,
    title: n.type === "new_report" ? NEW_REPORT_TITLE[lang] : "EarthCare",
    body: bodyText(n, lang),
    priority: "high",
    sound: "default",
    channelId: CHANNEL_ID,
    data: {
      url: n.report_id ? `/report/${n.report_id}` : n.type === "mystery_drop" ? "/map" : "/notifications",
      notificationId: n.id,
      reportId: n.report_id,
      type: n.type,
    },
  };
}
