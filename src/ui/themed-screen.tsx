import { Fragment, type ReactElement } from 'react';

import { useAppearance } from './mode';

/** Draws a screen again, with the new colours, when the appearance changes. */
export function ThemedScreen({ children }: { children: ReactElement }) {
  return <Fragment key={useAppearance()}>{children}</Fragment>;
}

/** `screenLayout` of a navigator. Screens that hold another navigator are left out: theirs does it. */
export function themedLayout(...navigators: string[]) {
  return function ThemedLayout({ children, route }: { children: ReactElement; route: { name: string } }) {
    return navigators.includes(route.name) ? children : <ThemedScreen>{children}</ThemedScreen>;
  };
}
