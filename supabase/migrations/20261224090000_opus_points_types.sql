-- P5 points engine, part 1. New enum values sit in their own file because
-- PostgreSQL cannot use a value in the transaction that adds it.
ALTER TYPE public.point_action_type ADD VALUE IF NOT EXISTS 'streak_bonus';
ALTER TYPE public.point_action_type ADD VALUE IF NOT EXISTS 'first_comment_bonus';
ALTER TYPE public.point_action_type ADD VALUE IF NOT EXISTS 'points_reversed';
ALTER TYPE public.point_action_type ADD VALUE IF NOT EXISTS 'points_restored';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'week_one';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'points_report';
