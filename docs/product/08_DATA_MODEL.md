# 08 — Data Model: PowerBase

> **What this file is:** the actual database structure Muse built, read directly from the live hub database (`~/workspace/ts-spaces/facebook-groups/app.db`, read-only, 2026-12-12). Nothing is invented. Tables, columns, and row counts are verbatim from `.schema` and `SELECT COUNT(*)`. Related databases (CRM dashboard, e-book space) are listed at the end.

## 8.1 Hub database — overview

- **Engine:** SQLite (`app.db`, with `-shm`/`-wal` sidecars), accessed via Drizzle ORM (`drizzle-orm` 0.45.2).
- **Tables:** 16 (15 domain tables + `__drizzle_migrations`).
- **Row counts (2026-12-12):** seeded content exists; **no live members** — `member_profiles` 0, `leaderboard_entries` 0, `my_activity` 0, `my_profiles` 0, `my_interactions` 0, `mod_applications` 0.

| Table | Rows | Purpose |
|---|---|---|
| groups | 4 | The four leagues |
| rules | 8 | Shared rules (6) + ESMG-only rules (2) |
| guide_steps | 89 | Welcome guide pages (20 ESMG + 23 × 3 regional) |
| mod_slots | 29 | Moderator badge slots (5 ESMG + 8 × 3 regional) |
| sample_posts | 52 | Sample engagement templates (13 × 4 groups) |
| library_guides | 1 | The combined HONEST Sales and Marketing guide (outline only) |
| guide_sections | 15 | Its 15 sections |
| mod_applications | 0 | Applications to moderate |
| leaderboard_entries | 0 | Leaderboard rows (admin-entered) |
| member_profiles | 0 | Member mini-profiles (directory) |
| weekly_recaps | 4 | One draft recap per group (week of Nov 30, 2026) |
| my_activity | 0 | The owner's logged activity (points) |
| my_checklist | 1 | The owner's checklist progress (1 row: ESMG step 17, not done) |
| my_profiles | 0 | The owner's own mini-profile per group |
| my_interactions | 0 | The owner's connection log (who they interacted with) |
| __drizzle_migrations | — | Migration bookkeeping |

## 8.2 Table definitions (verbatim from `.schema`)

```sql
CREATE TABLE groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT '',
  scope_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'not_started',
  cover_status TEXT NOT NULL DEFAULT 'not_started',
  facebook_url TEXT NOT NULL DEFAULT '',
  member_count INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  vision TEXT NOT NULL DEFAULT '',
  target_members INTEGER,
  target_mods_min INTEGER,
  target_mods_max INTEGER
);

CREATE TABLE rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER REFERENCES groups(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE guide_steps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE mod_slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id),
  category TEXT NOT NULL,
  person_name TEXT NOT NULL DEFAULT '',
  business_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  notes TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  social_tags TEXT NOT NULL DEFAULT '',
  banner_headline TEXT NOT NULL DEFAULT ''
);

CREATE TABLE sample_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  purpose TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE library_guides (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER REFERENCES groups(id),
  kind TEXT NOT NULL DEFAULT 'general',
  title TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  intro TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE guide_sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guide_id INTEGER NOT NULL REFERENCES library_guides(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE mod_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id),
  category TEXT NOT NULL DEFAULT '',
  applicant_name TEXT NOT NULL,
  business_name TEXT NOT NULL DEFAULT '',
  primary_market TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  social_tags TEXT NOT NULL DEFAULT '',
  why TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE leaderboard_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id),
  member_name TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 0,
  week_label TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE member_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id),
  display_name TEXT NOT NULL,
  business_name TEXT NOT NULL DEFAULT '',
  headline TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  coverage_area TEXT NOT NULL DEFAULT '',
  trade_category TEXT NOT NULL DEFAULT '',
  primary_market TEXT NOT NULL DEFAULT '',
  link_url TEXT NOT NULL DEFAULT '',
  link_label TEXT NOT NULL DEFAULT '',
  contact_info TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  secondary_markets text DEFAULT '' NOT NULL,
  verified integer DEFAULT 0 NOT NULL,
  avatar_blob_key text DEFAULT '' NOT NULL,
  image_blob_keys text DEFAULT '' NOT NULL
);

CREATE TABLE weekly_recaps (
  id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  group_id integer NOT NULL,
  week_label text DEFAULT '' NOT NULL,
  new_members integer,
  member_count integer,
  top_person_name text DEFAULT '' NOT NULL,
  top_person_points integer DEFAULT 0 NOT NULL,
  top_post_title text DEFAULT '' NOT NULL,
  challenges text DEFAULT '' NOT NULL,
  body text DEFAULT '' NOT NULL,
  created_at integer NOT NULL,
  FOREIGN KEY (group_id) REFERENCES groups(id)
);

CREATE TABLE my_activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id),
  kind TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  points INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE my_checklist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id),
  item_key TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);

CREATE TABLE my_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id),
  display_name TEXT NOT NULL DEFAULT '',
  business_name TEXT NOT NULL DEFAULT '',
  headline TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  coverage_area TEXT NOT NULL DEFAULT '',
  trade_category TEXT NOT NULL DEFAULT '',
  primary_market TEXT NOT NULL DEFAULT '',
  secondary_markets TEXT NOT NULL DEFAULT '',
  verified INTEGER NOT NULL DEFAULT 0,
  avatar_blob_key TEXT NOT NULL DEFAULT '',
  image_blob_keys TEXT NOT NULL DEFAULT '',
  link_url TEXT NOT NULL DEFAULT '',
  link_label TEXT NOT NULL DEFAULT '',
  contact_info TEXT NOT NULL DEFAULT '',
  joined_date TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX my_profiles_group_id_unique ON my_profiles (group_id);

CREATE TABLE my_interactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id),
  person_name TEXT NOT NULL,
  direction TEXT NOT NULL,
  kind TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
```

Notes on the schema as built:

- `rules.group_id` and `library_guides.group_id` are **nullable**: `NULL` means shared / global (6 shared rules; the 1 library guide has `group_id` NULL — it belongs to the network, not to one league).
- `my_activity.kind` values (from `logMyActivity`): `like`, `comment`, `first_comment`, `post`, and an invite kind ("a batch of invites") — the like/invite kinds are the Bug 42 residue.
- `my_activity` has **no screenshot/blob field and no proof field** — the claim form as built stores kind + quantity + points + note only.
- `my_checklist.item_key` values are guide-step keys like `step:17`; the single live row is group 1, `step:17`, done = 0.
- `leaderboard_entries` are admin-entered rows (name, points, streak_days, week_label) — the leaderboard is **not** computed from `my_activity` in the schema; the "midnight tally" is a described behaviour, not a table or a job in the hub.
- There is **no users/accounts table, no roles table, no leads table, no messages table, no notifications table, no events table, no tags table, no QR table, no reviews table, no payments table**. All of those are `[NOT DISCUSSED]` as data, or cut.
- `groups.status` and `cover_status` are `'not_started'` for all four groups; `facebook_url` is empty for all four; `member_count` is NULL for all four. The hub does not know whether the Facebook groups exist.

## 8.3 ER diagram (matches the actual schema)

```mermaid
erDiagram
    groups ||--o{ rules : "has (nullable = shared)"
    groups ||--o{ guide_steps : has
    groups ||--o{ mod_slots : has
    groups ||--o{ sample_posts : has
    groups ||--o{ mod_applications : has
    groups ||--o{ leaderboard_entries : has
    groups ||--o{ member_profiles : has
    groups ||--o{ weekly_recaps : has
    groups ||--o{ my_activity : has
    groups ||--o{ my_checklist : has
    groups ||--o{ my_profiles : "has (unique per group)"
    groups ||--o{ my_interactions : has
    library_guides ||--o{ guide_sections : has
    groups ||--o{ library_guides : "owns (nullable = network)"
    groups {
        int id PK
        string slug UK
        string name
        string kind
        string region
        string scope_note
        string status
        string cover_status
        string facebook_url
        int member_count
        int target_members
        int target_mods_min
        int target_mods_max
        string vision
    }
    member_profiles {
        int id PK
        int group_id FK
        string display_name
        string business_name
        string headline
        string bio
        string coverage_area
        string trade_category
        string primary_market
        string secondary_markets
        string link_url
        string link_label
        string contact_info
        int verified
        string avatar_blob_key
        string image_blob_keys
    }
    my_activity {
        int id PK
        int group_id FK
        string kind
        int quantity
        int points
        string note
    }
    leaderboard_entries {
        int id PK
        int group_id FK
        string member_name
        int points
        int streak_days
        string week_label
    }
```

## 8.4 What the hub does NOT model (gaps for the app)

| Missing entity | Why it matters |
|---|---|
| Member / user account | No identity, no login, no per-member dashboard. The `my_*` tables are single-user (owner) tables. The app needs a real `users` table and a per-group `memberships` table. |
| Cross-group identity | No key links the same person across leagues. Design note says Facebook profile link first, email second — not built. |
| Lead | No lead object at all (see `04_LEAD_OWNERSHIP_AND_ROUTING.md`). |
| Post / comment (app feed) | The feed lives in Facebook; the hub stores only point-log rows, not posts. |
| Claim + proof | No screenshot/proof storage; no claim status (pending/approved/rejected). |
| Warning / removal record | No table for warnings, removals, or appeals. |
| Verification | `verified` is a flag only; no photo submission or validation record. |
| Event / announcement | No table (recaps are the only announcement-like object). |
| Tag | No table. |
| QR / invite code | No table. |
| Notification | No table. |
| Payment / monetization | No table — monetization `[NOT DISCUSSED]`. |
| E-book read progress | No table — tracking `[UNDECIDED]`. |

## 8.5 Related databases (not part of PowerBase, listed for completeness)

### CRM dashboard (`~/workspace/ts-spaces/crm-dashboard/app.db`)
Dylan's own follower CRM — **separate product**. Tables: `accounts`, `contacts`, `engagements`, `posts`, `snapshots`, `sync_runs`. 8 actions: `getDashboard`, `refreshData`, `saveSyncData`, `updateContact`, `importStoryViewers`, `importFollowersText`, `addManualEngagement`, `applySuppliedData`. Scoring there is different (Instagram: 3 per like + 10 per comment + 1 per story viewed; Facebook: 10 per comment + 1 per story viewed). Do not reuse its scoring for PowerBase.

### eBook creation workspace (`~/workspace/ts-spaces/ebook-creation/app.db`)
Project tracker for the e-books (projects, sources, notes, tasks, outlines). 15 actions (`getWorkspace`, `seedWorkspace`, `addProject`, …). Not a PowerBase runtime database.

### Group Bugs register (`~/workspace/ts-spaces/group-bugs/app.db`)
One table: `bugs` (42 rows) with `system_key`, `system_label`, `title`, `problem`, `human_vs_auto`, `handling`, `automation`, `severity`, `status`. See `12_TECHNICAL_BUILD_STATE.md` §12.6.

### "What Muse Can Do" space (`~/workspace/ts-spaces/what-muse-can-do-in-facebook-groups/app.db`)
Two tables: `capabilities` (16 rows) and `settings` (headline, intro, bottomLine, memberWarning). See `12_TECHNICAL_BUILD_STATE.md` §12.5.

## 8.6 Identity and privacy notes

- The hub stores no passwords, tokens, or credentials. Member contact info (`contact_info`, `link_url`) is free text and empty in all rows (0 member profiles exist).
- `[SENSITIVE – omitted]`: nothing sensitive is in this export. If the app stores member emails, phone numbers, or photo-validation images, those need the app's own privacy and retention rules — none were ever discussed. See `14_OPEN_QUESTIONS.md` Q31–Q33.
- One member, four groups: the anticipated-bugs review requires one member record per person per group, linked by a single key the member does not change (Facebook profile link first, email second), with points not transferring between groups. That keying does not exist in the hub schema.

---
Source: `~/workspace/ts-spaces/facebook-groups/app.db` (`.schema` + row counts, read-only, 2026-12-12) / `~/workspace/ts-spaces/crm-dashboard/app.db` / `~/workspace/ts-spaces/ebook-creation/app.db` / `~/workspace/ts-spaces/group-bugs/app.db` / `~/workspace/ts-spaces/what-muse-can-do-in-facebook-groups/app.db`
