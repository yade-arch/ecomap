// The World Coin: a round yellow coin with a "C".
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

export function Coin({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessibilityLabel="World Coins">
      <Defs>
        <LinearGradient id="coinRim" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFE680" />
          <Stop offset="1" stopColor="#E59A0B" />
        </LinearGradient>
        <LinearGradient id="coinFace" x1="0.2" y1="0" x2="0.8" y2="1">
          <Stop offset="0" stopColor="#FFEC8E" />
          <Stop offset="1" stopColor="#F8BC1C" />
        </LinearGradient>
      </Defs>
      <Circle cx="20" cy="20" r="19" fill="url(#coinRim)" stroke="#B87708" strokeWidth="1.2" />
      <Circle cx="20" cy="20" r="14" fill="url(#coinFace)" stroke="#D8920D" strokeWidth="1.2" />
      {/* the "C" is drawn, so it looks the same with every font */}
      <Path d="M25.6 15.2 A7.6 7.6 0 1 0 25.6 24.8" fill="none" stroke="#9A5E05" strokeWidth="4.2" strokeLinecap="round" />
    </Svg>
  );
}
