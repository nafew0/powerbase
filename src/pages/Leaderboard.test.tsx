import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import Leaderboard from './Leaderboard';

const { getGroupBySlug, getGroupById } = vi.hoisted(() => ({ getGroupBySlug: vi.fn(), getGroupById: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'viewer' } }) }));
vi.mock('@/services/group', () => ({ getGroupBySlug, getGroupById }));
vi.mock('@/services', () => ({ getUserRank: async () => null }));
vi.mock('@/components/leaderboard', () => ({ LeaderboardTable: ({ groupId }: { groupId?: string }) => <div data-testid="leaderboard-table">{groupId || 'global'}</div> }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

function visit(path: string) {
    render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/leagues/:slug/leaderboard" element={<Leaderboard />} /></Routes></MemoryRouter>);
}

it('resolves a league slug before loading its leaderboard and links back to the league', async () => {
    getGroupBySlug.mockResolvedValue({ id: 'sample-group-id', slug: 'design-studio' });
    visit('/leagues/design-studio/leaderboard');
    expect((await screen.findByTestId('leaderboard-table')).textContent).toBe('sample-group-id');
    expect(getGroupBySlug).toHaveBeenCalledWith('design-studio', 'viewer');
    expect(screen.getByRole('link', { name: 'Back to League' }).getAttribute('href')).toBe('/leagues/design-studio');
});

it('supports leaderboard-card links that contain the league UUID', async () => {
    const id = '53daa590-1bd1-40ba-a341-a28df6079654';
    getGroupById.mockResolvedValue({ id, slug: 'design-studio' });
    visit(`/leagues/${id}/leaderboard`);
    expect((await screen.findByTestId('leaderboard-table')).textContent).toBe(id);
    expect(getGroupById).toHaveBeenCalledWith(id, 'viewer');
    expect(getGroupBySlug).not.toHaveBeenCalled();
});

it('does not fall back to the global leaderboard when the league does not exist', async () => {
    getGroupBySlug.mockResolvedValue(null);
    visit('/leagues/missing/leaderboard');
    expect(await screen.findByRole('heading', { name: 'League not found' })).toBeTruthy();
    expect(screen.queryByTestId('leaderboard-table')).toBeNull();
});
