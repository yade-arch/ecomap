// Web build: local push notifications are phone-only, so the web bundle does not load
// expo-notifications at all (it only logs "not supported on web" warnings there).
// The phone version lives in drop-alerts.tsx.
export function MysteryDropAlerts() {
  return null;
}
