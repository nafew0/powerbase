import { Navigate } from 'react-router-dom';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/services/supabase';
import type { Tables } from '@/types';
import { Chip } from '@/ui';

export type Choices = {
    leagues: Pick<Tables<'groups'>, 'id' | 'name' | 'slug' | 'description'>[];
    trades: Tables<'trades'>[];
    markets: Tables<'markets'>[];
};

export function useChoices() {
    const [choices, setChoices] = useState<Choices>();
    const [error, setError] = useState('');
    useEffect(() => {
        let alive = true;
        void supabase.rpc('join_choices').then(({ data, error }) => {
            if (!alive) return;
            if (!data || error) return setError('Could not load leagues. Refresh to try again.');
            const result = data as unknown as Choices;
            setChoices({ leagues: result.leagues ?? [], trades: result.trades ?? [], markets: result.markets ?? [] });
        });
        return () => { alive = false; };
    }, []);
    return { choices, error };
}

export function LeaguePicker({ choices, ids, change }: {
    choices: Choices; ids: string[]; change: (value: string[]) => void;
}) {
    return <div className="flex flex-wrap gap-2">
        {choices.leagues.map(g => <Chip key={g.id} className="min-h-11" title={g.description ?? g.name}
            league={g.name} selected={ids.includes(g.id)}
            onClick={() => change(ids.includes(g.id) ? ids.filter(id => id !== g.id) : [...ids, g.id])}>
            {g.name}
        </Chip>)}
    </div>;
}

export async function adminPost(path: string, body: object) {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error('Please sign in again.');
    const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Could not save. Please try again later.');
    return result as { sent?: boolean };
}

export function AdminPage({ title, children }: { title: string; children: ReactNode }) {
    const { isPlatformAdmin } = useAuth();
    if (!isPlatformAdmin) return <Navigate to="/" replace />;
    return <section className="space-y-5 text-sm text-pb-text">
        <h1 className="text-2xl font-semibold">{title}</h1>{children}
    </section>;
}
