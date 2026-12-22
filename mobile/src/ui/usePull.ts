import { useCallback, useState } from 'react';

/** Pull to refresh. The spinner shows only for a pull, not for quiet updates. */
export function usePull(refetch: () => Promise<unknown>) {
    const [refreshing, setRefreshing] = useState(false);
    const onRefresh = useCallback(() => {
        setRefreshing(true);
        void refetch().finally(() => setRefreshing(false));
    }, [refetch]);
    return { refreshing, onRefresh };
}
