-- The lists people choose from when they apply. Until now only seed.sql had them, so a
-- new live project had empty lists and nobody could finish an application.
-- Trades: Dylan's eight regional trades and five ESMG subjects. Areas: the places named in
-- the plan and a few samples, until Dylan gives the full list. Admins edit both in
-- Admin > Leagues; a name that is there already stays as it is.
INSERT INTO public.trades (scope, name) VALUES
    ('regional', 'Real Estate Agency / Brokerage'), ('regional', 'Videographer'), ('regional', 'Content Creator'),
    ('regional', 'P&C Insurance Agent'), ('regional', 'Life Insurance Agent'), ('regional', 'Health Insurance Agent'),
    ('regional', 'Contractor'), ('regional', 'Builder'),
    ('esmg', 'Marketing'), ('esmg', 'Sales'), ('esmg', 'CRM'), ('esmg', 'Digital Marketing'), ('esmg', 'Website'),
    ('all', 'Other')
ON CONFLICT DO NOTHING;

INSERT INTO public.markets (group_id, name)
SELECT g.id, area.name
FROM (VALUES
    ('esmg', ARRAY['Worldwide', 'United States', 'Canada', 'United Kingdom', 'Bangladesh']),
    ('sflbl', ARRAY['Palm Beach', 'West Palm Beach', 'Boca Raton', 'Fort Lauderdale', 'Las Olas', 'Hollywood', 'Miami', 'Brickell', 'Coral Gables', 'Doral']),
    ('dfwbl', ARRAY['Dallas', 'Fort Worth', 'McKinney', 'College Station', 'Plano', 'Arlington']),
    ('mibl', ARRAY['Detroit', 'Ann Arbor', 'Kalamazoo', 'Lansing', 'Grand Rapids'])
) AS league (slug, names)
JOIN public.groups g ON g.slug = league.slug AND g.kind = 'league'
CROSS JOIN LATERAL unnest(league.names) AS area (name)
ON CONFLICT DO NOTHING;
