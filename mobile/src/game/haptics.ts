import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { choice } from './settings';

// One vibration per reward tier (docs/DESIGN.md §7.4). Phones without a
// vibration motor ignore these.
const run = (job: () => Promise<void>) => {
    if (Platform.OS !== 'web' && choice('vibration')) job().catch(() => undefined);
};

export const tap = () => run(() => Haptics.selectionAsync());

export function rewardHaptic(tier: 1 | 2 | 3 | 4 | 5): void {
    if (tier === 1) return run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    if (tier <= 3) return run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    run(async () => {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        await new Promise(resolve => setTimeout(resolve, 140));
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    });
}
