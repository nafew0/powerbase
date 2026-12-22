-- Service request alerts also go to phones (P7 with the mobile app's push_rules).
-- One switch, "Service requests", and no text on the lock screen.
INSERT INTO public.push_rules (type, topic, private) VALUES
    ('request_routed', 'requests', true),
    ('request_open', 'requests', true),
    ('request_interest', 'requests', true),
    ('request_recommendation', 'requests', true),
    ('request_follow_up', 'requests', true)
ON CONFLICT (type) DO NOTHING;
