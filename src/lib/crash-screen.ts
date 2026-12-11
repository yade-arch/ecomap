// Shows a fatal JavaScript error on screen instead of letting Android close the app,
// so a tester can send a screenshot. Native (Java/C++) crashes are not caught here.
// Imported first by index.js, before any screen code runs.
import { Alert, Platform } from 'react-native';

type Handler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsType = { getGlobalHandler: () => Handler; setGlobalHandler: (handler: Handler) => void };

const utils = (globalThis as { ErrorUtils?: ErrorUtilsType }).ErrorUtils;

if (Platform.OS !== 'web' && utils) {
  const previous = utils.getGlobalHandler();
  let shown = false;
  utils.setGlobalHandler((error, isFatal) => {
    if (!isFatal) return previous(error, isFatal);
    if (shown) return;
    shown = true;
    const e = error as { message?: string; stack?: string };
    Alert.alert('Hata (ekran görüntüsü al)', `${e?.message ?? String(error)}\n\n${String(e?.stack ?? '').slice(0, 900)}`);
  });
}
