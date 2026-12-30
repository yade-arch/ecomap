// Colours of the My World page: a bright sky with white cards in the light appearance, a night sky
// with dark glass in the dark one.
import { Platform, type ViewStyle } from 'react-native';

import { isDark, themed } from '@/ui/mode';

export const world = themed(() => (isDark
  ? {
      sky: ['#0D143C', '#2A3774', '#6A5890'] as const,
      cloud: 0.26,
      stars: true,
      panel: 'rgba(25, 31, 62, 0.82)',
      border: 'rgba(255, 255, 255, 0.14)',
      tile: 'rgba(255, 255, 255, 0.08)',
      ink: '#F3F5FF',
      muted: '#B9BFDC',
      accent: '#7FE79B',
      onAccent: '#10261A',
      accentSoft: 'rgba(127, 231, 155, 0.18)',
      track: 'rgba(255, 255, 255, 0.16)',
      sheet: '#1B2244',
      scrim: 'rgba(5, 8, 24, 0.6)',
    }
  : {
      sky: ['#9FCBF8', '#CDE7FD', '#FFF1E4'] as const,
      cloud: 0.95,
      stars: false,
      panel: 'rgba(255, 255, 255, 0.84)',
      border: 'rgba(255, 255, 255, 0.95)',
      tile: 'rgba(236, 245, 255, 0.92)',
      ink: '#1C2B47',
      muted: '#5A6A87',
      accent: '#1F9D5C',
      onAccent: '#FFFFFF',
      accentSoft: 'rgba(31, 157, 92, 0.13)',
      track: 'rgba(28, 43, 71, 0.12)',
      sheet: '#F7FBFF',
      scrim: 'rgba(28, 43, 71, 0.35)',
    }));

/** hides what sticks out; on web `clip` also stops the browser from scrolling the view to it */
export const clipped: ViewStyle = Platform.OS === 'web' ? ({ overflow: 'clip' } as object) : { overflow: 'hidden' };

export const cardShadow = themed(() => ({ boxShadow: isDark ? '0px 6px 18px rgba(0, 0, 0, 0.35)' : '0px 6px 18px rgba(54, 94, 148, 0.18)' }));
