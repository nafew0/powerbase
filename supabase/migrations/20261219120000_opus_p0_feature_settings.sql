-- P0 (Opus): switch off Roost features that PowerBase removes in v1
-- (DEV_PLAN.md §2). The code is unhooked in P0 and deleted in P2 (Astra);
-- turning the settings off makes the database agree with the app until then.

UPDATE site_settings
SET value = 'disabled', updated_at = NOW()
WHERE key IN ('feature_live_room', 'feature_activations', 'feature_roadmap', 'feature_showcase');
