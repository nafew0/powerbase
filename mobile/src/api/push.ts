import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { HONEST } from '@/theme/tokens';
import { supabase } from './client';

// Expo Go on Android has no phone notifications, and a phone needs the Expo
// project id for its address. Until both are there, everything here stays quiet.
const canPush = Platform.OS !== 'web' && !(Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient);
const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;

export type Permission = 'granted' | 'denied' | 'ask' | 'none';

export async function pushPermission(): Promise<Permission> {
    if (!canPush) return 'none';
    const status = await Notifications.getPermissionsAsync();
    return status.granted ? 'granted' : status.canAskAgain ? 'ask' : 'denied';
}

export async function askForPush(): Promise<Permission> {
    if (!canPush) return 'none';
    await prepareChannel();
    const status = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } });
    return status.granted ? 'granted' : status.canAskAgain ? 'ask' : 'denied';
}

// Android shows nothing without a channel.
async function prepareChannel(): Promise<void> {
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'PowerBase', importance: Notifications.AndroidImportance.HIGH, lightColor: HONEST.gold });
}

let registered: string | null = null;

/** Tells the server where to reach this phone. Safe to call at every start. */
export async function registerDevice(): Promise<void> {
    if (!canPush || !projectId || (await pushPermission()) !== 'granted') return;
    await prepareChannel();
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await supabase.rpc('register_device' as never, { p_token: token, p_platform: Platform.OS, p_version: Constants.expoConfig?.version ?? null } as never);
    if (error) throw error;
    registered = token;
}

/** Before signing out: the next person on this phone must not get these. */
export async function forgetDevice(): Promise<void> {
    if (!canPush) return;
    await Notifications.setBadgeCountAsync(0).catch(() => false);
    await Notifications.dismissAllNotificationsAsync().catch(() => undefined);
    if (!registered) return;
    const { error } = await supabase.from('device_tokens' as never).delete().eq('token', registered);
    // Without a connection the server cannot be told, so the phone stops listening instead.
    if (error) await Notifications.unregisterForNotificationsAsync().catch(() => undefined);
    registered = null;
}
