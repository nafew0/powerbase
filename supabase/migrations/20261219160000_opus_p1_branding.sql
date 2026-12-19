-- P1 (Opus): PowerBase name and HONEST gold in site settings (docs/DESIGN.md §10).
-- Logo and favicon URLs stay empty so the app uses the files shipped in public/.

UPDATE site_settings SET value = v.value, updated_at = NOW()
FROM (VALUES
    ('site_name', 'PowerBase'),
    ('site_tagline', 'Do business with the people you know'),
    ('site_description', 'A private commerce community.'),
    ('primary_color', '#c1b38d')
) AS v(key, value)
WHERE site_settings.key = v.key;
