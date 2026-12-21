// Where the user put their objects. Kept on the device (localStorage; SQLite-backed on native).
import { useCallback, useMemo, useState } from 'react';

import { type Placed, readPlaced } from './garden';

function read(key: string): Placed[] {
  try {
    return readPlaced(JSON.parse(localStorage.getItem(key) ?? 'null'));
  } catch {
    return [];
  }
}

export function useGarden(owner: string) {
  const key = `ec.garden.${owner}`;
  const [version, setVersion] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` re-reads after a change
  const placed = useMemo(() => read(key), [key, version]);
  const change = useCallback(
    (next: (list: Placed[]) => Placed[]) => {
      try {
        localStorage.setItem(key, JSON.stringify(next(read(key))));
      } catch {
        // storage unavailable: nothing can be kept
      }
      setVersion((v) => v + 1);
    },
    [key],
  );
  return { placed, change };
}
