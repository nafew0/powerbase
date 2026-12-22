import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { myPoints, type MyPoints } from '@/api/feed';
import { useSession } from '@/session/SessionProvider';
import { Coin } from '@/ui/Coin';
import { rewardHaptic } from './haptics';

type ViewRef = ComponentRef<typeof View>;
interface Spot { x: number; y: number }
interface Flight { id: number; from: Spot; to: Spot; coins: number }

interface Points {
    points: number | null;
    streak: number;
    /** The visible points pill, where coins land. */
    target: RefObject<ViewRef | null>;
    /** After something that may earn points: reads the new total and flies the difference. */
    settle: (from: Spot) => void;
}

const PointsContext = createContext<Points | null>(null);
const FLY = 850;

function FlyingCoin({ from, to, index }: { from: Spot; to: Spot; index: number }) {
    const t = useSharedValue(0);
    useEffect(() => { t.value = withDelay(index * 90, withTiming(1, { duration: FLY, easing: Easing.inOut(Easing.cubic) })); }, [index, t]);
    const bend = from.x + (index % 2 ? 90 : -70) + index * 12;
    const style = useAnimatedStyle(() => {
        const q = 1 - t.value;
        const x = q * q * from.x + 2 * q * t.value * bend + t.value * t.value * to.x;
        const y = q * q * from.y + 2 * q * t.value * (Math.min(from.y, to.y) + 60) + t.value * t.value * to.y;
        return { opacity: t.value === 0 || t.value === 1 ? 0 : 1, transform: [{ translateX: x - 11 }, { translateY: y - 11 }, { scaleX: Math.cos(t.value * 9) }] };
    });
    return <Animated.View style={[styles.coin, style]}><Coin size={22} /></Animated.View>;
}

export function PointsProvider({ children }: { children: ReactNode }) {
    const { userId, access } = useSession();
    const client = useQueryClient();
    const still = useReducedMotion();
    const target = useRef<ViewRef | null>(null);
    const [flights, setFlights] = useState<Flight[]>([]);
    const next = useRef(0);
    const key = useMemo(() => ['points', userId], [userId]);
    const { data } = useQuery({ queryKey: key, queryFn: () => myPoints(userId!), enabled: access === 'member' && Boolean(userId) });

    const settle = useCallback((from: Spot) => {
        if (!userId) return;
        const before = client.getQueryData<MyPoints>(key);
        void myPoints(userId).then(after => {
            const land = () => client.setQueryData(key, after);
            if (before === undefined || after.points <= before.points) return land();
            rewardHaptic(after.streak > before.streak ? 2 : 1);
            if (still || !target.current) return land();
            target.current.measureInWindow((x, y, width, height) => {
                if (!width) return land();
                const id = next.current++;
                setFlights(old => [...old, { id, from, to: { x: x + 20, y: y + height / 2 }, coins: Math.min(5, 1 + Math.floor((after.points - before.points) / 3)) }]);
                setTimeout(() => { land(); rewardHaptic(1); }, FLY);
                setTimeout(() => setFlights(old => old.filter(flight => flight.id !== id)), FLY + 700);
            });
        }).catch(() => undefined);
    }, [client, key, still, userId]);

    const value = useMemo(() => ({ points: data?.points ?? null, streak: data?.streak ?? 0, target, settle }), [data, settle]);
    return (
        <PointsContext.Provider value={value}>
            {children}
            <View style={styles.layer} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {flights.map(flight => Array.from({ length: flight.coins }, (_, i) => <FlyingCoin key={`${flight.id}-${i}`} from={flight.from} to={flight.to} index={i} />))}
            </View>
        </PointsContext.Provider>
    );
}

export function usePoints(): Points {
    const points = useContext(PointsContext);
    if (!points) throw new Error('usePoints must be used inside PointsProvider');
    return points;
}

const styles = StyleSheet.create({
    layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none', zIndex: 60 },
    coin: { position: 'absolute', left: 0, top: 0 },
});
