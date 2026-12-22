-- P7 service requests, part 1. New enum values sit in their own file because
-- PostgreSQL cannot use a value in the transaction that adds it.
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'request_routed';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'request_open';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'request_interest';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'request_recommendation';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'request_follow_up';
