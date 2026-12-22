import Svg, { Polygon } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { sparkPoints } from './geometry';

/** The starburst from the logo: the active tab and the head of every arc. */
export function Spark({ size = 26, color }: { size?: number; color?: string }) {
    const { colors } = useTheme();
    return (
        <Svg width={size} height={size} viewBox="0 0 26 26">
            <Polygon points={sparkPoints(13, 12.5)} fill={color ?? colors.spark} />
        </Svg>
    );
}
