import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { myRequests, oneRequest, requestsForMe, type RequestBase } from '@/api/requests';
import { queryClient } from '@/api/query';
import { nextOpening } from './words';

export const reloadRequests = () => queryClient.invalidateQueries({ queryKey: ['requests'] });

/** A request is never broadcast: alerts say when to look again (InboxProvider), and so does the end of the 24 hours. */
function useOpening(requests: RequestBase[]) {
    const opening = nextOpening(requests);
    useEffect(() => {
        if (!opening) return;
        const timer = setTimeout(() => void reloadRequests(), Math.max(0, opening - Date.now()) + 1000);
        return () => clearTimeout(timer);
    }, [opening]);
}

export function useRequestLists(userId: string | null) {
    const mine = useQuery({ queryKey: ['requests', 'mine', userId], queryFn: myRequests, enabled: Boolean(userId), staleTime: 0 });
    const forMe = useQuery({ queryKey: ['requests', 'for-me', userId], queryFn: requestsForMe, enabled: Boolean(userId), staleTime: 0 });
    useOpening([...(mine.data ?? []), ...(forMe.data ?? [])]);
    return { mine, forMe };
}

export function useRequest(id: string) {
    const query = useQuery({ queryKey: ['requests', id], queryFn: () => oneRequest(id), staleTime: 0 });
    useOpening(query.data ? [query.data] : []);
    return query;
}
