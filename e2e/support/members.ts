import { randomUUID } from 'node:crypto';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../src/types/database';
import { q, rows, sql } from './db';
import { STACK } from './stack';

export type League = 'esmg' | 'sflbl' | 'dfwbl' | 'mibl';

export interface NewMember {
    /** First name. The rest of the name is unique, so a search finds one member. */
    name?: string;
    /** Default: SFLBL. */
    leagues?: League[];
    role?: 'admin' | 'moderator';
    /** Default: approved. "applicant" has sent an application, "new" has only signed in. */
    status?: 'approved' | 'applicant' | 'new';
    /** Approved this many days ago. From 7 days on, last week's ceremony waits for them. */
    daysAgo?: number;
    /** A basic listing. Without it the member has none. */
    listing?: { intent?: 'offer' | 'find' | 'both'; trade?: string; area?: string; headline?: string; phone?: string };
    fullProfile?: boolean;
}

export interface Member {
    id: string;
    email: string;
    username: string;
    /** "Maya Kestrel4821" */
    name: string;
    first: string;
    session: Session;
    /** The app's own way to the database, signed in as this member: everything a member may do and nothing more. */
    api: SupabaseClient<Database>;
}

/** Short and different every time: for titles, names and words a test looks for later. */
export const unique = () => randomUUID().replace(/-/g, '').slice(0, 9).replace(/\d/g, digit => 'ghjkmnpqrs'[Number(digit)]);
/** Of every member these tests make. New in each worker, and good for nothing outside the test database. */
export const PASSWORD = `E2e-${randomUUID()}`;

/** A trade and an area nobody else uses, so requests, badges and searches of one test never meet another's. */
export async function newTrade(league: League = 'sflbl') {
    const trade = `Trade ${unique()}`, area = `Area ${unique()}`;
    const [ids] = await rows<{ league: string; trade: string; area: string }>(`SELECT g.id AS league, gen_random_uuid() AS trade, gen_random_uuid() AS area FROM groups g WHERE slug = ${q(league)}`);
    await sql(`INSERT INTO trades (id, scope, name) VALUES (${q(ids.trade)}, ${q(league === 'esmg' ? 'esmg' : 'regional')}, ${q(trade)});
        INSERT INTO markets (id, group_id, name) VALUES (${q(ids.area)}, ${q(ids.league)}, ${q(area)});`);
    return { trade, area, ids };
}

export async function signIn(email: string, password: string) {
    const api = createClient<Database>(STACK.supabase, STACK.key, { auth: { persistSession: false, autoRefreshToken: false } });
    for (let attempt = 1; ; attempt++) {
        const { data, error } = await api.auth.signInWithPassword({ email, password });
        if (!error) return { api, session: data.session };
        // On a very busy computer the auth server gives up after ten seconds.
        if (attempt === 3 || !/timed out/i.test(error.message)) throw new Error(`${email} could not sign in: ${error.message}`);
    }
}

/** Makes one member with an account of their own. */
export async function createMember(options: NewMember = {}): Promise<Member> {
    const { name: first = 'Robin', leagues = ['sflbl'], role, status = 'approved', daysAgo, listing, fullProfile } = options;
    const id = randomUUID(), word = unique();
    const username = `${first.toLowerCase()}_${word}`;
    const name = `${first} ${word[0].toUpperCase()}${word.slice(1)}`;
    const email = `${username}@example.test`;
    const inLeagues = `slug IN (${leagues.map(q).join(',')})`;
    await sql(`BEGIN;
        INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
            created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
        VALUES (${q(id)}, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', ${q(email)},
            extensions.crypt(${q(PASSWORD)}, extensions.gen_salt('bf', 4)), now(), '{"provider":"email","providers":["email"]}',
            jsonb_build_object('username', ${q(username)}, 'display_name', ${q(name)}), now(), now(), '', '', '', '');
        INSERT INTO auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
        VALUES (${q(id)}, ${q(id)}, jsonb_build_object('sub', ${q(id)}, 'email', ${q(email)}, 'email_verified', true), 'email', now(), now());
        ${status === 'applicant' ? `INSERT INTO applications (user_id, email, name, league_ids, intent, contribution, heard_from)
            SELECT ${q(id)}, ${q(email)}, ${q(name)}, array_agg(id), 'find', 'I will recommend the people I hire here.', 'A friend' FROM groups WHERE ${inLeagues};` : ''}
        ${status === 'approved' ? `UPDATE profiles SET member_status = 'approved', approved_at = now() - ${q(`${daysAgo ?? 0} days`)}::interval${role ? `, role = ${q(role)}` : ''} WHERE id = ${q(id)};
            INSERT INTO group_members (group_id, user_id) SELECT id, ${q(id)} FROM groups WHERE ${inLeagues} ON CONFLICT DO NOTHING;` : ''}
        ${fullProfile ? `INSERT INTO full_profile_unlocks (user_id) VALUES (${q(id)}) ON CONFLICT DO NOTHING;` : ''}
        ${listing ? `UPDATE business_profiles SET intent = ${q(listing.intent ?? 'offer')}, headline = ${q(listing.headline ?? 'Good work, on time.')}, listing_saved_at = now(),
            trade_id = (SELECT id FROM trades WHERE name = ${q(listing.trade ?? null)} LIMIT 1), market_id = (SELECT id FROM markets WHERE name = ${q(listing.area ?? 'Miami')} LIMIT 1) WHERE user_id = ${q(id)};` : ''}
        ${listing?.phone ? `INSERT INTO contact_methods (user_id, phone, email) VALUES (${q(id)}, ${q(listing.phone)}, ${q(email)});` : ''}
        -- What arranging them would celebrate is not what a test is about.
        DELETE FROM reward_inbox WHERE user_id = ${q(id)};
        DELETE FROM notifications WHERE user_id = ${q(id)};
        COMMIT;`);
    return { id, email, username, name, first, ...await signIn(email, PASSWORD) };
}

/** Throws when the database said no, so an arrangement that failed is not mistaken for a result. */
export async function done<T>(call: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<NonNullable<T>> {
    const { data, error } = await call;
    if (error) throw new Error(error.message);
    return data as NonNullable<T>;
}

const leagueIds = new Map<string, Promise<string>>();
export function leagueId(slug: League): Promise<string> {
    if (!leagueIds.has(slug)) leagueIds.set(slug, sql(`SELECT id FROM groups WHERE slug = ${q(slug)}`));
    return leagueIds.get(slug)!;
}

/** A post by this member, written the way the app writes it. */
export async function writePost(member: Member, title: string, { content = 'Something worth reading, in one sentence.', league = 'sflbl' as League } = {}) {
    return done(member.api.from('posts').insert({ author_id: member.id, group_id: await leagueId(league), title, content: `<p>${content}</p>` }).select('id').single());
}

export async function writeComment(member: Member, post: string, content: string) {
    return done(member.api.from('comments').insert({ author_id: member.id, post_id: post, content }).select('id').single());
}
