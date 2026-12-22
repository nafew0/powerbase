import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: { staleTime: 30_000, gcTime: 30 * 60_000, retry: 1 },
        mutations: { retry: 0 },
    },
});

// Returning to the app counts as focus, so stale screens refresh then.
if (Platform.OS !== 'web') AppState.addEventListener('change', state => focusManager.setFocused(state === 'active'));
