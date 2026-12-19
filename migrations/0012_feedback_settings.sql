BEGIN;

ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS feedback_enabled boolean
NOT NULL DEFAULT true;

ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS feedback_visible boolean
NOT NULL DEFAULT false;

COMMIT;
