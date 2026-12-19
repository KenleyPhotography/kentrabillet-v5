BEGIN;

CREATE TABLE IF NOT EXISTS public.kb_feedback (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id uuid NOT NULL REFERENCES public.events(id),
    owner_id uuid NOT NULL REFERENCES public.kb_profiles(id),
    customer_name text NOT NULL,
    customer_email text,
    category text NOT NULL CHECK (
        category IN (
            'suggestion',
            'reclamation',
            'appreciation',
            'autre'
        )
    ),
    message text NOT NULL CHECK (
        char_length(message) BETWEEN 5 AND 2000
    ),
    status text NOT NULL DEFAULT 'unread'
        CHECK (status IN ('unread','read','resolved')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kb_feedback_inbox
ON public.kb_feedback(owner_id,status,created_at DESC);

ALTER TABLE public.kb_feedback ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.kb_feedback
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE
ON public.kb_feedback TO service_role;

COMMIT;
