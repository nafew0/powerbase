import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';
import type { Database } from '../../../src/types/database';
import { chunkedStore, decoded } from './chunkedStore';
import { ENV } from './env';

const secure = decoded(chunkedStore({
    get: key => SecureStore.getItemAsync(key),
    set: (key, value) => SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }),
    remove: key => SecureStore.deleteItemAsync(key),
}));

export const supabase = createClient<Database>(ENV.supabaseUrl, ENV.supabaseKey, {
    auth: {
        storageKey: 'powerbase-session',
        ...(Platform.OS === 'web' ? {} : { storage: secure }),
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
    },
});

// Refresh the session only while someone is looking at the app.
AppState.addEventListener('change', state => {
    if (state === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
});

export type Tables = Database['public']['Tables'];
export type Row<T extends keyof Tables> = Tables[T]['Row'];

// The current token, for private photos and videos, which are fetched outside supabase-js.
let accessToken: string | null = null;
const listeners = new Set<() => void>();
supabase.auth.onAuthStateChange((_event, session) => {
    accessToken = session?.access_token ?? null;
    listeners.forEach(listener => listener());
});
export const tokenStore = {
    get: () => accessToken,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
};
