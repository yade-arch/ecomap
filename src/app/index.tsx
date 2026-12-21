import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { clearReturnToProfile, returnToProfile } from '@/ui/mode';

// The map is the home screen (the profile screen right after a theme change reloaded the app).
export default function Index() {
  const [href] = useState(() => (returnToProfile ? '/profile' : '/map') as '/profile' | '/map');
  useEffect(clearReturnToProfile, []);
  return <Redirect href={href} />;
}
