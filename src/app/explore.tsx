import { Redirect } from 'expo-router';

// Old /explore route, redirects to the map.
export default function Explore() {
  return <Redirect href="/map" />;
}
