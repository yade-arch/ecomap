// The My World texts in the app's current language (see texts.ts).
import { useMemo } from 'react';

import { useI18n } from '@/i18n';

import { type WorldText, worldText } from './texts';

export { groupKey, itemKey, type WorldKey, type WorldText } from './texts';

export function useWorldText(): WorldText {
  const { language } = useI18n();
  return useMemo(() => worldText(language), [language]);
}

