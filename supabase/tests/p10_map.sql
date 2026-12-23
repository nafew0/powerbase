-- P10: the reviewed map of everything the API can reach: tables and views with their
-- rights and rules, functions, Realtime and storage. A new table, function, right or
-- rule makes this suite fail and prints its line. Review it, then paste the line.
-- Run after a local reset (scripts/dev/db-test.sh). Everything rolls back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

-- 1. Tables and views ------------------------------------------------------------------
-- name | rights of members | rights of visitors | rules, and a fingerprint of their text
-- r read, a add, w change, d delete. "(r)" means: only some columns. "none" has no row rules
-- and must give nobody a right, except the two leaderboard views, which filter themselves.
CREATE FUNCTION pg_temp.rights(p_role text, p_table oid) RETURNS text LANGUAGE sql STABLE AS $$
    SELECT coalesce(string_agg(CASE WHEN has_table_privilege(p_role, p_table, priv) THEN letter
        WHEN priv IN ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES') AND has_any_column_privilege(p_role, p_table, priv) THEN '(' || letter || ')' END, '' ORDER BY n), '')
    FROM (VALUES (1, 'SELECT', 'r'), (2, 'INSERT', 'a'), (3, 'UPDATE', 'w'), (4, 'DELETE', 'd'), (5, 'TRUNCATE', 'T'), (6, 'REFERENCES', 'x'), (7, 'TRIGGER', 't')) v(n, priv, letter) $$;
CREATE TEMP VIEW table_map AS
    SELECT c.relname::text AS name, concat_ws(' | ', c.relname, pg_temp.rights('authenticated', c.oid), pg_temp.rights('anon', c.oid),
        CASE WHEN c.relrowsecurity THEN (SELECT count(*) FROM pg_policy p WHERE p.polrelid = c.oid) || ' ' || coalesce((SELECT left(md5(string_agg(
            p.polname::text || p.polcmd::text || p.polpermissive::text || p.polroles::regrole[]::text || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-'), E'\n' ORDER BY p.polname)), 6)
            FROM pg_policy p WHERE p.polrelid = c.oid), '-') ELSE 'none' END) AS line
    FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'f');
CREATE TEMP TABLE reviewed_tables (line text);
INSERT INTO reviewed_tables SELECT btrim(line) FROM regexp_split_to_table($map$
achievements | r |  | 2 135af2
activation_product_secrets |  |  | 0 -
activation_products | rawd | r | 6 bb93f5
activation_requests | rad | r | 6 e7ffb9
activation_usage | rawd | r | 4 188386
admin_minutes |  |  | 1 ee21c4
alert_rules |  |  | 1 ee21c4
announcement_dismissals | rawd | r | 3 00c3c9
announcements | rawd | r | 6 d774ea
applications | r |  | 1 320ed1
assets | rawd | r | 6 50fd30
blocked_words | rad |  | 2 d93fbd
business_areas | r |  | 2 79bb5c
business_profiles | r |  | 2 aab9ba
categories | rawd | r | 5 92833f
checklist_progress | r |  | 2 135af2
closed_weeks | r |  | 2 a20a3c
comment_votes | rawd | r | 6 4df6b4
comments | rawd | r | 10 2f2343
contact_methods | r |  | 2 489e59
content_reports |  |  | 1 ee21c4
device_tokens | rd |  | 2 9456f7
event_attendees | rawd | r | 6 0fdbac
events | rawd | r | 5 3d5e9e
feature_request_comments | rawd |  | 8 ba05eb
feature_requests | rawd |  | 9 d0d564
file_deletions |  |  | 1 ee21c4
follows | rawd | r | 5 629c61
full_profile_unlocks | r |  | 2 aa46ec
group_assets | rawd | r | 4 c4ac88
group_members | rawd | r | 7 d94e4f
groups | rawd |  | 5 5e0e00
invites | r |  | 1 33cce7
leaderboard_all_time | r |  | none
leaderboard_entries | r |  | 2 26514b
leaderboard_weekly | r |  | none
lesson_completions | rawd | r | 4 223ee3
library_guide_versions | r |  | 2 409ec8
library_guides | r |  | 4 ce753b
live_session_messages | rawd | r | 7 f83d6f
live_session_rsvps | rawd | r | 6 60275a
live_sessions | rawd | r | 4 059d7f
markets | rawd | r | 2 8518d6
member_blocks | r |  | 2 ba6d9d
member_listings |  |  | none
member_streaks | r |  | 2 135af2
member_verifications | r |  | 2 cff282
member_visits |  |  | 1 ee21c4
messages | rawd | r | 6 d97037
moderation_log | r |  | 2 cb7c03
modules | rawd | r | 5 1b8007
notification_preferences | rawd | r | 4 3cb09a
notifications | r(w)d | r | 4 981205
password_reset_tokens |  |  | 1 2b7e24
point_activities | r |  | 2 c79ab7
point_reports | r |  | 2 790c29
points_admin_log | r |  | 2 b38b1b
posts | rawd | r | 7 82a271
profiles | rawd |  | 5 5a3b43
push_jobs |  |  | 0 -
push_muted | rad |  | 1 d87da1
push_rules |  |  | 0 -
push_tickets |  |  | 0 -
qr_sources | r |  | 1 67b5ce
reactions | rawd | r | 6 52e9a5
recordings | rawd | r | 5 0aef31
removed_accounts |  |  | 1 ee21c4
request_followups | r |  | 2 0f7805
request_interests | r |  | 2 ca9648
request_recommendations | r |  | 2 3b91d9
reward_inbox | r |  | 2 3aa076
reward_state |  |  | 1 ee21c4
saved_contacts | r |  | 3 a507c4
sent_reminders |  |  | 1 ee21c4
service_requests | (r) |  | 2 7e4c10
showcase_images | rawd | r | 7 39128f
showcase_reviews | rawd | r | 10 cadd1d
showcase_tag_relations | rawd | r | 6 5463a2
showcase_tags | rawd | r | 7 b8935f
showcases | rawd | r | 12 3939bf
site_settings | rawd | r | 4 81d6b4
streak_restores | r |  | 2 71790a
stripe_customers | rawd | r | 2 c27cf2
stripe_subscriptions | rawd | r | 2 891409
stripe_webhook_logs |  |  | 0 -
trade_badges | r |  | 2 8e4de1
trades | rawd | r | 2 9ef48f
week_boards |  |  | none
week_one_actions | r |  | 2 6ef83e
week_one_checks | r |  | 2 53fdbc
weekly_standings | r |  | 2 61cc48
$map$, E'\n') line WHERE btrim(line) <> '';
SELECT is_empty('SELECT line FROM table_map EXCEPT SELECT line FROM reviewed_tables', 'every table and view has been reviewed as it is now');
SELECT is_empty('SELECT line FROM reviewed_tables EXCEPT SELECT line FROM table_map', 'and the list holds nothing that is gone');
SELECT is((SELECT string_agg(relname, ', ' ORDER BY relname) FROM pg_class c WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p', 'v', 'm') AND NOT relrowsecurity
    AND pg_temp.rights('authenticated', oid) <> ''), 'leaderboard_all_time, leaderboard_weekly', 'only these two are read without row rules');
SELECT is((SELECT string_agg(name, ', ') FROM table_map WHERE split_part(line, ' | ', 3) ~ '[awdTxt]'), NULL, 'a visitor writes nowhere');
SELECT is((SELECT string_agg(name, ', ') FROM table_map WHERE split_part(line, ' | ', 2) ~ '[Txt]'), NULL, 'nobody can empty a table past its rules');
-- Every table a member may touch asks first whether this account may use the app now.
SELECT is((SELECT string_agg(c.relname, ', ' ORDER BY c.relname) FROM pg_class c WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND pg_temp.rights('authenticated', oid) <> ''
    AND NOT EXISTS (SELECT FROM pg_policy p WHERE p.polrelid = c.oid AND NOT p.polpermissive AND p.polcmd = '*' AND pg_get_expr(p.polqual, p.polrelid) LIKE '%is\_session\_allowed()%')),
    'applications, device_tokens, invites, markets, push_muted, qr_sources, trades', 'except these, which ask in their own rules or hold only the reader''s own rows (p10_actors checks them)');

-- 2. Functions ----------------------------------------------------------------------------
-- name(arguments) | DEFINER runs with the owner's rights | who may call it | who it answers
CREATE TEMP VIEW function_map AS
    SELECT p.oid, p.proname::text AS name, p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') | ' || CASE WHEN p.prosecdef THEN 'DEFINER' ELSE 'invoker' END
        || ' | ' || CASE WHEN has_function_privilege('anon', p.oid, 'execute') THEN 'everyone' ELSE 'signed in' END AS line
    FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prorettype <> 'trigger'::regtype
      AND (has_function_privilege('authenticated', p.oid, 'execute') OR has_function_privilege('anon', p.oid, 'execute'));
CREATE TEMP TABLE reviewed_functions (line text, answers text);
INSERT INTO reviewed_functions SELECT btrim(left(line, length(line) - strpos(reverse(line), '|'))), btrim(right(line, strpos(reverse(line), '|') - 1)) FROM regexp_split_to_table($map$
accept_terms(p_version text) | DEFINER | signed in | own account
admin_adjust_points(p_user uuid, p_points integer, p_reason text) | DEFINER | signed in | admins
admin_answer_points_report(p_report uuid, p_answer text) | DEFINER | signed in | admins
admin_member_points(p_user uuid) | DEFINER | signed in | admins
admin_metrics(p_now timestamp with time zone, p_weeks integer) | DEFINER | signed in | admins
admin_moderation_log(p_member uuid, p_limit integer, p_offset integer) | DEFINER | signed in | admins
admin_reports(p_state text, p_limit integer, p_offset integer) | DEFINER | signed in | admins
admin_requests(p_status text, p_league uuid, p_trade uuid, p_limit integer, p_offset integer) | DEFINER | signed in | admins
admin_restore_streak(p_user uuid, p_reason text) | DEFINER | signed in | admins
admin_sources(p_now timestamp with time zone) | DEFINER | signed in | admins
admin_waiting() | DEFINER | signed in | admins
admin_week_one_action(p_user uuid, p_action text, p_note text) | DEFINER | signed in | admins
answer_follow_up(p_request uuid, p_answer text, p_member uuid) | DEFINER | signed in | members: own
award_points(p_user_id uuid, p_action_type point_action_type, p_points integer, p_group_id uuid, p_description text, p_reference_id uuid) | DEFINER | signed in | admins
ban_user(target_user_id uuid, admin_user_id uuid, ban_reason text, ban_duration interval) | DEFINER | signed in | admins
block_member(p_member uuid) | DEFINER | signed in | members
can_access_group(p_user_id uuid, p_group_id uuid) | DEFINER | signed in | yes or no
can_manage_event(p_group_id uuid) | DEFINER | signed in | yes or no
check_group_admin(p_group_id uuid, p_user_id uuid) | DEFINER | signed in | yes or no
check_group_membership(p_group_id uuid, p_user_id uuid) | DEFINER | signed in | yes or no
claim_ceremony(p_week date) | DEFINER | signed in | members: own
claim_invite() | DEFINER | signed in | own account
claim_rewards() | DEFINER | signed in | members: own
close_request(p_request uuid, p_outcome text, p_member uuid) | DEFINER | signed in | members: own
conversation_list(p_limit integer) | invoker | signed in | members: own
create_guide(p_title text) | DEFINER | signed in | admins
create_post(p_group uuid, p_title text, p_content text, p_photos jsonb) | invoker | signed in | members
et_day(p_at timestamp with time zone) | invoker | signed in | calculation
et_midnight(p_day date) | invoker | signed in | calculation
et_week(p_at timestamp with time zone) | invoker | signed in | calculation
express_interest(p_request uuid, p_note text) | DEFINER | signed in | members
extract_mentions(content text) | invoker | signed in | calculation
feed_page(p_group uuid, p_author uuid, p_post uuid, p_before timestamp with time zone, p_before_id uuid, p_limit integer) | invoker | signed in | members
full_profile_progress() | DEFINER | signed in | members: own
game_board(p_period text, p_group uuid, p_limit integer) | DEFINER | signed in | members
get_activation_stats() | DEFINER | signed in | moderators
get_active_announcements(user_id uuid, p_group_id uuid) | DEFINER | signed in | members
get_leaderboard_for_period(p_group_id uuid, p_period_start timestamp with time zone, p_limit integer, p_offset integer) | DEFINER | signed in | members
get_remaining_activations(p_user_id uuid, p_product_id uuid) | DEFINER | signed in | members: own
get_request(p_request uuid) | DEFINER | signed in | members
get_user_rank(p_user_id uuid, p_group_id uuid, p_period_start date, p_period_end date) | DEFINER | signed in | members
has_active_request(p_user_id uuid, p_product_id uuid) | DEFINER | signed in | yes or no
has_active_subscription(p_user_id uuid) | DEFINER | signed in | yes or no
has_premium_access(p_user_id uuid) | DEFINER | signed in | yes or no
is_applicant() | DEFINER | signed in | applicants
is_feature_available(p_key text) | DEFINER | everyone | visitors
is_group_admin_or_mod(group_id uuid, user_id uuid) | DEFINER | signed in | yes or no
is_group_member(group_id uuid, user_id uuid) | DEFINER | signed in | yes or no
is_group_public(p_group_id uuid) | DEFINER | signed in | yes or no
is_platform_admin(user_uuid uuid) | DEFINER | signed in | yes or no
is_platform_moderator(user_uuid uuid) | DEFINER | signed in | yes or no
is_session_allowed() | DEFINER | signed in | yes or no
is_superadmin(user_uuid uuid) | DEFINER | signed in | yes or no
join_choices() | DEFINER | signed in | applicants
list_saved_contacts() | DEFINER | signed in | members: own
log_admin_minute() | DEFINER | signed in | moderators
mark_all_notifications_read() | DEFINER | signed in | members: own
mark_message_read(p_message_id uuid) | DEFINER | signed in | members: own
mark_rules_read() | DEFINER | signed in | own account
member_business_profile(p_member uuid) | DEFINER | signed in | members
moderate_item(p_kind text, p_target uuid, p_action text, p_reason text) | DEFINER | signed in | admins
my_ban_reason() | DEFINER | signed in | own account
my_blocked_members() | DEFINER | signed in | members: own
my_game() | DEFINER | signed in | members: own
my_points() | DEFINER | signed in | members: own
my_requests() | DEFINER | signed in | members: own
my_unread() | invoker | signed in | members: own
onboarding_allowed() | DEFINER | signed in | own account
order_guides(p_guides uuid[]) | DEFINER | signed in | admins
preview_request(p_league uuid, p_trade uuid, p_market uuid) | DEFINER | signed in | members
process_activation_request(p_request_id uuid, p_processor_id uuid, p_status activation_request_status, p_admin_notes text) | DEFINER | signed in | moderators
publish_guide(p_guide uuid, p_on boolean) | DEFINER | signed in | admins
recommend_member(p_request uuid, p_member uuid) | DEFINER | signed in | admins
register_device(p_token text, p_platform text, p_version text) | DEFINER | signed in | own account
remove_contact(p_contact uuid) | DEFINER | signed in | members: own
remove_trade_badge(p_badge uuid) | DEFINER | signed in | admins
report_item(p_kind text, p_target uuid, p_reason text, p_note text) | invoker | signed in | members
report_points(p_message text) | DEFINER | signed in | members: own
request_activation(p_user_id uuid, p_product_id uuid, p_website_url text, p_wp_username text, p_wp_password text, p_notes text) | DEFINER | signed in | members: own
requests_for_me() | DEFINER | signed in | members
rules_read_at() | DEFINER | signed in | members: own
save_business_listing(p_intent text, p_trade uuid, p_market uuid, p_headline text) | DEFINER | signed in | members: own
save_contact(p_contact uuid, p_note text) | DEFINER | signed in | members: own
save_contact_methods(p_phone text, p_email text, p_whatsapp text, p_messenger text) | DEFINER | signed in | members: own
save_full_profile(p_bio text, p_areas uuid[], p_photos text[], p_social_links jsonb, p_website text) | DEFINER | signed in | members: own
save_guide(p_guide uuid, p_version integer, p_title text, p_summary text, p_body text) | DEFINER | signed in | admins
search_directory(p_query text, p_trade uuid, p_area uuid, p_league uuid, p_limit integer, p_offset integer) | DEFINER | signed in | members
search_posts(p_search_term text, p_group_id uuid) | invoker | signed in | members
search_users(p_search_term text) | invoker | signed in | members
send_message(p_to uuid, p_content text, p_photos jsonb) | invoker | signed in | members
send_request(p_league uuid, p_trade uuid, p_market uuid, p_details text, p_first uuid) | DEFINER | signed in | members
set_member_verified(p_member uuid, p_verified boolean) | DEFINER | signed in | admins
set_trade_badge(p_league uuid, p_trade uuid, p_member uuid) | DEFINER | signed in | admins
set_welcome_post(p_post uuid, p_on boolean) | DEFINER | signed in | admins
submit_join(p_name text, p_avatar text, p_intent text, p_leagues uuid[], p_trade uuid, p_market uuid, p_contribution text, p_heard text, p_source text) | DEFINER | signed in | applicants
toggle_comment_vote(p_user_id uuid, p_comment_id uuid, p_vote_type text) | invoker | signed in | members
toggle_reaction(p_user_id uuid, p_reactable_type text, p_reactable_id uuid, p_reaction_type text) | invoker | signed in | members
trade_badge_holder(p_league uuid, p_trade uuid) | DEFINER | signed in | members
unban_user(target_user_id uuid, admin_user_id uuid) | DEFINER | signed in | admins
unblock_member(p_member uuid) | DEFINER | signed in | members: own
weekly_results(week_start date) | DEFINER | signed in | members
withdraw_interest(p_request uuid) | DEFINER | signed in | members: own
$map$, E'\n') line WHERE btrim(line) <> '';
SELECT is_empty('SELECT line FROM function_map EXCEPT SELECT line FROM reviewed_functions', 'every function that can be called has been reviewed');
SELECT is_empty('SELECT line FROM reviewed_functions EXCEPT SELECT line FROM function_map', 'and the list holds nothing that is gone');
SELECT is((SELECT string_agg(p.oid::regprocedure::text, ', ') FROM pg_proc p WHERE p.pronamespace IN ('public'::regnamespace, 'private'::regnamespace) AND p.prosecdef
    AND NOT EXISTS (SELECT FROM unnest(p.proconfig) c WHERE c LIKE 'search\_path=%')), NULL, 'every function with the owner''s rights has a fixed search path');
SELECT is((SELECT string_agg(p.proname, ', ' ORDER BY 1) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND has_function_privilege('anon', p.oid, 'execute') AND p.prorettype <> 'trigger'::regtype),
    'is_feature_available', 'a visitor calls one function: is this feature on');

-- What each group means is tried here, with real arguments, as four accounts that may
-- not use the app: waiting, declined, removed, and signed in without the second step.
UPDATE profiles SET member_status = 'declined' WHERE username = 'rory';
UPDATE profiles SET is_banned = true WHERE username = 'ben';
-- The profile does not know about the second step yet; the factor counts.
INSERT INTO auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret) SELECT gen_random_uuid(), id, 'phone', 'totp', 'verified', now(), now(), 'x' FROM profiles WHERE username = 'rosa';
CREATE FUNCTION pg_temp.example(p_type text, p_name text) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$ SELECT CASE
    WHEN p_name IN ('p_user', 'p_member', 'p_contact', 'target_user_id', 'p_author') THEN quote_literal((SELECT id FROM public.profiles WHERE username = 'maya')) || '::uuid'
    WHEN p_name IN ('user_id', 'p_user_id', 'admin_user_id', 'p_processor_id', 'user_uuid') THEN 'auth.uid()'
    WHEN p_name IN ('p_group', 'p_group_id', 'p_league', 'group_id') THEN quote_literal((SELECT id FROM public.groups WHERE slug = 'sflbl')) || '::uuid'
    WHEN p_name = 'p_trade' THEN quote_literal((SELECT id FROM public.trades WHERE name = 'Videographer')) || '::uuid'
    WHEN p_name IN ('p_market', 'p_area') THEN quote_literal((SELECT id FROM public.markets WHERE name = 'Miami')) || '::uuid'
    WHEN p_name = 'p_request' THEN quote_literal((SELECT id FROM public.service_requests WHERE status = 'open' LIMIT 1)) || '::uuid'
    WHEN p_name IN ('p_post', 'p_target', 'p_reactable_id') THEN quote_literal((SELECT id FROM public.posts LIMIT 1)) || '::uuid'
    WHEN p_name = 'p_comment_id' THEN quote_literal((SELECT id FROM public.comments LIMIT 1)) || '::uuid'
    WHEN p_name IN ('p_kind', 'p_reactable_type') THEN '''post''' WHEN p_name = 'p_reaction_type' THEN '''like''' WHEN p_name = 'p_vote_type' THEN '''up''' WHEN p_name = 'p_period' THEN '''week'''
    WHEN p_type = 'uuid' THEN 'gen_random_uuid()' WHEN p_type = 'uuid[]' THEN 'ARRAY[gen_random_uuid()]' WHEN p_type = 'text' THEN '''a word''' WHEN p_type = 'text[]' THEN 'ARRAY[]::text[]'
    WHEN p_type = 'integer' THEN '10' WHEN p_type = 'boolean' THEN 'true' WHEN p_type = 'jsonb' THEN '''[]''::jsonb' WHEN p_type = 'date' THEN '''2026-12-14''::date'
    WHEN p_type LIKE 'timestamp%' THEN 'now() - interval ''90 days''' WHEN p_type = 'interval' THEN 'interval ''1 day''' ELSE 'NULL::' || p_type END $$;
CREATE FUNCTION pg_temp.answers(p_groups text[]) RETURNS SETOF text LANGUAGE plpgsql AS $$
DECLARE f record; who record; said text; n bigint;
BEGIN
    FOR who IN SELECT id, username FROM public.profiles WHERE username IN ('jules', 'rory', 'ben', 'rosa') LOOP
        FOR f IN SELECT m.name, (SELECT string_agg(pg_temp.example(format_type(t, NULL), p.proargnames[o]), ', ' ORDER BY o) FROM unnest(p.proargtypes) WITH ORDINALITY z(t, o)) AS arguments
            FROM function_map m JOIN reviewed_functions r USING (line) JOIN pg_proc p ON p.oid = m.oid WHERE r.answers = ANY (p_groups) LOOP
            BEGIN
                PERFORM set_config('request.jwt.claims', json_build_object('sub', who.id, 'role', 'authenticated', 'aal', 'aal1')::text, true), set_config('request.jwt.claim.sub', who.id::text, true);
                SET LOCAL ROLE authenticated;
                EXECUTE format('SELECT count(*), left(string_agg(x::text, '' ''), 80) FROM (SELECT x FROM public.%I(%s) x) y WHERE x IS NOT NULL AND x::text NOT IN ('''', ''f'', ''false'', ''{}'', ''[]'', ''(0,0)'')', f.name, f.arguments) INTO n, said;
                RAISE EXCEPTION '%', CASE WHEN n > 0 THEN 'answer ' || said ELSE 'nothing' END;
            EXCEPTION WHEN OTHERS THEN
                RESET ROLE;
                IF SQLERRM LIKE 'answer %' THEN RETURN NEXT who.username || ' ' || f.name || ': ' || SQLERRM; END IF;
            END;
        END LOOP;
    END LOOP;
    PERFORM set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
END $$;
GRANT SELECT ON function_map, reviewed_functions TO authenticated;
SELECT is_empty($$ SELECT * FROM pg_temp.answers(ARRAY['members', 'members: own', 'admins', 'moderators', 'yes or no']) $$, 'none of these answers an account that may not use the app');
SELECT set_eq($$ SELECT regexp_replace(a, ': .*', '') FROM pg_temp.answers(ARRAY['applicants', 'own account']) a $$,
    ARRAY['jules is_applicant', 'jules join_choices', 'jules onboarding_allowed', 'rory onboarding_allowed'], 'someone who waits learns that they wait, and the choices of the form');
SELECT is((SELECT string_agg(DISTINCT answers, ', ' ORDER BY answers) FROM reviewed_functions), 'admins, applicants, calculation, members, members: own, moderators, own account, visitors, yes or no', 'every function is in one of these groups');

-- 3. Everything else that hands out rows --------------------------------------------------
SELECT is((SELECT string_agg(tablename, ', ' ORDER BY tablename) FROM pg_publication_tables WHERE pubname = 'supabase_realtime'),
    'achievements, checklist_progress, comments, event_attendees, group_members, live_session_messages, live_sessions, member_streaks, messages, notifications, point_activities, posts, reactions, reward_inbox',
    'Realtime sends changes of these tables, each through its own row rules');
SELECT is((SELECT string_agg(relname, ', ') FROM pg_class c JOIN pg_publication_tables t ON t.pubname = 'supabase_realtime' AND t.schemaname = 'public' AND t.tablename = c.relname
    WHERE c.relnamespace = 'public'::regnamespace AND (c.relreplident <> 'd' OR NOT c.relrowsecurity)), NULL, 'and a deleted row gives its id only');
SELECT is((SELECT string_agg(pubname, ', ' ORDER BY pubname) FROM pg_publication WHERE pubname !~ '^supabase_realtime'), NULL, 'nothing else is published');
SELECT is((SELECT string_agg(schemaname || '.' || tablename || ': ' || policyname || ' ' || cmd, ', ') FROM pg_policies WHERE schemaname IN ('realtime', 'storage')),
    'realtime.messages: Members hear that the leaderboard changed SELECT', 'one private topic, to listen only. Stored files have no rule, so only the API server reaches them');
SELECT is((SELECT string_agg(id, ', ') FROM storage.buckets WHERE public), NULL, 'no storage bucket is public');
SELECT is((SELECT string_agg(nspname, ', ' ORDER BY nspname) FROM pg_namespace WHERE has_schema_privilege('authenticated', oid, 'usage') AND nspname !~ '^(pg_|information_schema)'),
    'auth, extensions, graphql, graphql_public, private, public, realtime, storage, supabase_functions', 'the schemas a member''s rules may name. The API opens public only (supabase/config.toml)');
SELECT is((SELECT string_agg(relname, ', ') FROM pg_class WHERE relnamespace = 'private'::regnamespace AND relkind IN ('r', 'v', 'm') AND (has_table_privilege('authenticated', oid, 'select') OR has_table_privilege('anon', oid, 'select'))), NULL, 'and no table in private');
SELECT * FROM finish();
ROLLBACK;
