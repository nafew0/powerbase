import { Alert } from 'react-native';
import type { InfiniteData } from '@tanstack/react-query';
import { removeContact, saveContact, type BusinessProfile, type DirectoryRow } from '@/api/business';
import { queryClient } from '@/api/query';
import { rewardHaptic, tap } from '@/game/haptics';

function show(userId: string, saved: boolean) {
    queryClient.setQueriesData<InfiniteData<DirectoryRow[]>>({ queryKey: ['directory'] }, data => data && { ...data, pages: data.pages.map(page => page.map(row => (row.user_id === userId ? { ...row, saved } : row))) });
    queryClient.setQueryData<BusinessProfile | null>(['business', userId], old => old && { ...old, saved });
}

async function change(userId: string, saved: boolean): Promise<boolean> {
    show(userId, saved);
    try {
        await (saved ? saveContact(userId) : removeContact(userId));
        void queryClient.invalidateQueries({ queryKey: ['contacts'] });
        return true;
    } catch (error) {
        show(userId, !saved);
        Alert.alert('That did not work', (error as Error).message);
        return false;
    }
}

/** Saves a member at once. Removing asks first, because the private note goes too. */
export function toggleStar(person: { user_id: string; name: string; saved: boolean }, onSaved?: () => void): void {
    if (!person.saved) { rewardHaptic(1); void change(person.user_id, true).then(ok => { if (ok) onSaved?.(); }); return; }
    tap();
    Alert.alert(`Remove ${person.name}?`, 'Your private note about them is deleted too.', [
        { text: 'Keep', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => void change(person.user_id, false) },
    ]);
}
