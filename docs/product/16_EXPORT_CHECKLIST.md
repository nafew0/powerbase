# 16 — Export Checklist: PowerBase

> Final self-check, run 2026-12-12. Honest results — a fail is stated as a fail.

## Checks

### 1. Every workspace checked
| Workspace / source | Checked? | How |
|---|---|---|
| Facebook Groups hub code (`~/workspace/ts-spaces/facebook-groups/`) | ✅ | `server/src/actions.ts` (57 actions, seed constants, `logMyActivity` scorer), `client/src/App.tsx` (tabs, `POINTS_ROWS`, `POINT_OPPORTUNITIES`, `SECONDARY_CHECKLIST`, empty states), `package.json`, `app.db` schema + row counts + full dumps of groups/rules/guide_steps/mod_slots/sample_posts/library_guides/guide_sections/weekly_recaps/my_checklist |
| Facebook Groups hub (live space, slug `facebook-groups`) | ✅ | Via the hub DB + code (same source the space runs from); group/rule/guide data verified against the live DB |
| Group Bugs register (`group-bugs` space + app.db) | ✅ | All 42 bugs read with title, severity, status; Bugs 38–42 read in full |
| What Muse Can Do (`what-muse-can-do-in-facebook-groups` + app.db) | ✅ | All 16 capability rows + settings read in full |
| CRM dashboard (`crm-dashboard` + app.db) | ✅ | Tables + 8 actions listed; scoring from `~/MEMORY.md` and `~/workspace/crm-data/` (summary-level; full contact data not re-read — no member data belongs in this export) |
| eBook Creation (`ebook-creation`) | ✅ | 15 actions listed; project counts from build record |
| Michigan P&C Insurance space | ✅ | Space contents from build record + summary; one paragraph in file 13 |
| `~/workspace/goals/facebook-groups-creation/` (GOAL.md + files/) | ✅ | `ebook-source-analysis.md`, `reasons-we-market-filled.md`, `sales-process-filled.md`, `scout-job-bug42-scorer.md`, `today-dec-2-veto-checklist.md`, `facebook-groups-anticipated-bugs/` — all read |
| `~/workspace/goals/hnst-ebook-creation/` | ✅ | Charter, brief, handoff zip listing, returns mirror (CHANGELOG byte-identical to `your_files` copy) |
| `~/workspace/goals/crm-dashboard-for-dylan-mead-accounts/` | ⚠️ Partial | Goal workspace noted; CRM facts taken from `~/MEMORY.md` + `crm-data/` + app.db. GOAL.md itself not re-read line by line (no new decisions found in it beyond the summary record). |
| `~/workspace/your_files/esmg-covers/` | ✅ | All covers + mockups inventoried and copied to `img/` (35 files) |
| `~/workspace/your_files/grok-returns/22-traits/` | ✅ | PDF + cover + CHANGELOG + sources; defects verified by direct `pdftotext` extraction of both source and return PDFs |
| `~/workspace/user/files/` (7 draft PDFs) | ⚠️ Partial | **Not re-read cover to cover.** Contents taken from `ebook-source-analysis.md` (which states it read them in full on 2026-12-02), cross-checked by `pdfinfo` page counts and by direct text extraction of the 22 Traits PDFs only. |
| `~/MEMORY.md`, `~/memory/people/INDEX.md`, `~/memory/groups/INDEX.md` | ✅ | Read; PowerBase + Nafew entries (added 2026-12-12) used |
| `~/workspace/space-versions/` | ✅ | `facebook-groups` versions v4–v13 + `live` + `digests.json` noted |
| `~/workspace/crm-data/` | ⚠️ Partial | Scoring rules confirmed from `~/MEMORY.md`; raw contact/engagement files not re-read (customer data stays out of this export by design) |
| `scout-handoff-bug42.zip` contents | ⚠️ Partial | Listed (README, corrected-guide-wording, JOB, App.tsx, actions.ts), **not unpacked**. The Bug 42 fix scope in this export comes from the live DB + live code reads, which are the authoritative sources. |
| `client/src/App.tsx` full string extraction | ⚠️ Partial | Tabs, constants, empty states, and placeholders verified at the spots cited. **A full button-label string pass was not done** — see file 10 coverage note. |

**Process note (updated):** three parallel research subagents were spawned (hub code, e-books/guides, covers/CRM). The e-books report arrived first and was incorporated. The hub-code and covers/CRM reports arrived late (after the first full draft) and were reconciled into a v2 of the export: they corrected the re-seed claim (seed guards protect edited DB rows), added the unlock-bypass/verification-checkbox defect, the code's week-one "building" band, extra Bug 42 spots (GROWTH_CHECKLIST, RECAP_CHALLENGES, dashboard/fallback copy), the 4 recap cron jobs, the Overview tab + launch checklist, version history detail (v4–v13, no v1–v3, v9/v10 duplicate), the 9 named SFLBL markets, the "Obscurity is the only fear" campaign theme, and the missing ESMG cover #2 safe-zone image. No contradictions remain between the reports and the export; where a report and the live DB disagreed, the live DB governs and the disagreement is stated.

### 2. Every feature in 05
✅ — 27 features (F1–F27) with description, user stories (where they exist), acceptance criteria (where they exist), roles, and priority. Features with no design have `[NOT DISCUSSED]` instead of invented criteria.

### 3. Every gap marked and in 14
✅ — 100 numbered questions in `14_OPEN_QUESTIONS.md` (Q1–Q100), grouped by topic, BLOCKER-marked where building is blocked (9 BLOCKER flags). Marker counts across files 01–15 (grep, 2026-12-12): see §17 below — counts are computed, not estimated.

### 4. Diagrams match spec
✅ — 13 Mermaid diagrams, each drawn from the text in its own file: user journey (01), league structure (02), role hierarchy (03), onboarding/approval flowchart (03), lead routing with edge cases (04), feature priority quadrant (05), points engine (06), level progression stateDiagram (06), ER diagram (08), sitemap web (09), sitemap mobile (09), system architecture (12), roadmap quadrant (13). Every diagram marks `[NOT DISCUSSED]` / `[UNDECIDED]` branches where the text does; none invents a flow the text does not state.

### 5. Images exported or placeholdered
✅ — 35 images exported to `img/` (4 locked covers, 6 ESMG drafts, 9 SFLBL drafts, 4 DFWBL drafts, 8 mockups, 1 e-book cover, 3 Las Olas source photos) and embedded in file 15. 4 placeholders for images that do not exist in any workspace (CRM dashboard screenshot, hub UI screenshots, QR artwork, 22 Traits interior pages).

### 6. No sensitive material included
✅ — No passwords, login details, API keys, tokens, account emails, personal phone numbers/addresses, Farmers Insurance proprietary/confidential documents, or customer data appear anywhere in this export. Features depending on such material are marked `[SENSITIVE – omitted]` where relevant (profile contact-info field). The Michigan P&C section uses public Ad Library data only. No member rows exist in the hub (0 member profiles, 0 leaderboard entries), so no member data could leak.

### 7. Could a developer with no Muse access build from this export?
**⚠️ PARTIAL — not fully, and this must be said plainly.** A developer can build:
- The data model (exact schema in file 08), the hub-equivalent screens and tabs (file 09), the gamification engine as specified (file 06, modulo the two flagged arithmetic/wording contradictions), the profile schema (file 07), the checklists and rules verbatim (files 06, 10), the combined-guide outline and the filled e-book text (file 11), and the admin CRUD surface (file 12).

A developer **cannot** build the following from this export alone — Dylan's decisions are required first (all in file 14):
- Monetization (nothing was ever discussed) — BLOCKER.
- The lead object and routing (no lead model exists) — BLOCKER.
- Auth, roles enforcement, and per-member accounts (hub has none) — BLOCKER.
- The QR-code sign-up flow (named, never designed) — BLOCKER.
- Whether the native app replaces the Facebook groups or sits alongside them (decides the whole architecture) — BLOCKER.
- The claim-form screenshot flow (designed, not built; the built form is typed input).
- Events/conferences, tags, in-app messaging, notifications (mentioned or never discussed).
- The 22 Traits e-book (unfinished: Traits 3/6/21/22) and sales-process stages 3–8 (undictated).
- The Bug 42 fix (packaged, awaiting Dylan's go-ahead to send to Scout).

**Overall verdict:** this export is a faithful, complete record of what was decided and built as of 2026-12-12, with every gap marked. It is a buildable spec for the decided core, and an explicit decision list for the rest. It is not a complete build spec, because the product was never completely decided.

## 17. Marker counts (computed by grep over files 01–15)

| File | `[UNDECIDED]` | `[NOT DISCUSSED]` |
|---|---|---|
| 01_PRODUCT_VISION.md | 3 | 3 |
| 02_AUDIENCE_AND_PERSONAS.md | 3 | 9 |
| 03_ROLES_AND_PERMISSIONS.md | 11 | 11 |
| 04_LEAD_OWNERSHIP_AND_ROUTING.md | 2 | 22 |
| 05_FEATURES_FULL_SPEC.md | 4 | 22 |
| 06_GAMIFICATION_RULES.md | 6 | 3 |
| 07_PROFILE_SCHEMA.md | 0 | 15 |
| 08_DATA_MODEL.md | 1 | 2 |
| 09_SCREENS_AND_NAVIGATION.md | 0 | 1 |
| 10_UI_COPY_AND_CONTENT.md | 0 | 3 |
| 11_RESOURCES_AND_EBOOKS.md | 1 | 1 |
| 12_TECHNICAL_BUILD_STATE.md | 0 | 2 |
| 13_BUSINESS_MODEL_AND_ROADMAP.md | 1 | 5 |
| 15_GLOSSARY.md | 0 | 1 |
| **Subtotal (01–13 + 15)** | **32** | **100** |
| 14_OPEN_QUESTIONS.md (consolidation — markers repeated inside question text) | 43 | 47 |

(Counts are marker occurrences per file, including repeated markers for the same item in different files. File 14 consolidates them into 100 numbered questions, 9 flagged BLOCKER. The two "Changed from:" records are in file 06 §6.10 and file 12 §12.6.)

## 18. What was NOT verified

- Whether the four Facebook groups exist yet as live Facebook groups, and their URLs (hub `facebook_url` empty for all four).
- Whether the Bug 42 text fix claimed in the register's handling note was ever fully true (live DB contradicts it for the "dominate" step — reported as found).
- The onboarding-kit unlock-by-submit workflow (Bugs 38–39) as built code (marked `[NOT VERIFIED]` in file 12).
- Full button-label coverage of `client/src/App.tsx` (partial — see file 10).
- The contents of `scout-handoff-bug42.zip` beyond its file listing (not unpacked).
- The 7 draft PDFs beyond the existing analysis + 22 Traits verification (not re-read).
- Anything requiring a live browser or Facebook/Instagram sign-in (out of scope for this export session).

---
Source: this export (files 01–15) / live hub database and code read 2026-12-12 / Group Bugs register / `~/MEMORY.md`
