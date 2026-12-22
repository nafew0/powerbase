import { describe, expect, it, vi } from 'vitest';

vi.mock('@/services/supabase', () => ({ supabase: {} }));

import { buyerStatus, contactsOf, getRequest, nextOpening, providerStatus, type BuyerRequest, type InterestedMember, type ProviderRequest } from './requests';

const person = (id: string, name: string) => ({ user_id: id, display_name: name }) as InterestedMember;
const base = {
    id: 'r', league: 'SFLBL', trade: 'Videographer', area: 'Miami', details: 'A short film', status: 'open' as const, with_holder: true,
    created_at: '2026-12-23T10:00:00Z', opens_at: '2026-12-24T10:00:00Z', closes_at: '2027-01-06T10:00:00Z',
};
const buyer: BuyerRequest = {
    ...base, role: 'buyer', holder: { username: 'arif', display_name: 'Arif Khan', avatar_url: null }, interested: [], recommendation: null,
    follow_up: null, closed_at: null, close_reason: null, connected: false, connected_with: null,
};
const provider: ProviderRequest = { ...base, role: 'provider', can_answer: true, buyer: { display_name: 'Maya Reyes', avatar_url: null }, my_interest: null };

describe('service requests', () => {
    it('says where a buyer’s request stands', () => {
        expect(buyerStatus(buyer)).toBe('With Arif Khan first. Nobody has answered yet.');
        expect(buyerStatus({ ...buyer, with_holder: false, interested: [person('a', 'Arif')] })).toBe('Open to every provider. 1 interested.');
        expect(buyerStatus({ ...buyer, holder: null })).toBe('With the badge holder first. Nobody has answered yet.');
        expect(buyerStatus({ ...buyer, status: 'closed', close_reason: 'expired' })).toBe('Closed after 14 days.');
        expect(buyerStatus({ ...buyer, status: 'closed', close_reason: 'connected', connected: true, connected_with: 'Arif Khan' })).toBe('Closed. Connected with Arif Khan.');
        expect(buyerStatus({ ...buyer, status: 'closed', close_reason: 'connected', connected: true })).toBe('Closed. You connected.');
    });
    it('says where a provider stands', () => {
        expect(providerStatus(provider)).toBe('Only you can see this now.');
        expect(providerStatus({ ...provider, my_interest: { note: 'Yes', created_at: base.created_at } })).toBe('You are interested.');
        expect(providerStatus({ ...provider, status: 'closed' })).toBe('Closed.');
    });
    it('offers each person once when asking with whom', () => {
        const recommendation = { ...person('a', 'Arif'), recommended_by: 'Sara', recommended_at: base.created_at };
        expect(contactsOf({ ...buyer, interested: [person('a', 'Arif'), person('b', 'Rosa')], recommendation }).map(p => p.user_id)).toEqual(['a', 'b']);
    });
    it('finds the next moment a request opens', () => {
        const now = Date.parse('2026-12-23T12:00:00Z');
        expect(nextOpening([buyer, { ...base, opens_at: '2026-12-23T18:00:00Z' }], now)).toBe(Date.parse('2026-12-23T18:00:00Z'));
        expect(nextOpening([{ ...base, with_holder: false }], now)).toBeNull();
        expect(nextOpening([buyer], Date.parse('2026-12-25T00:00:00Z'))).toBeNull();
    });
    it('treats a broken link as a request that is not there', async () => {
        await expect(getRequest('not-an-id')).resolves.toBeNull();
    });
});
