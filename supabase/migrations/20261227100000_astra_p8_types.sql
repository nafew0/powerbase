-- P8 moderation and notifications, part 1. New enum values sit in their own
-- file because PostgreSQL cannot use a value in the transaction that adds it.
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'announcement';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'new_event';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'streak_reminder';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'content_report';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'moderation_notice';
