BEGIN;

ALTER TABLE public.kb_polls
ADD COLUMN IF NOT EXISTS title text;

ALTER TABLE public.kb_polls
ADD COLUMN IF NOT EXISTS questions jsonb;

UPDATE public.kb_polls
SET title = question,
    questions = jsonb_build_array(
        jsonb_build_object(
            'id', 'q1',
            'text', question,
            'type', 'single',
            'options', options,
            'required', true
        )
    )
WHERE questions IS NULL;

CREATE TABLE IF NOT EXISTS public.kb_poll_responses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    poll_id uuid NOT NULL
        REFERENCES public.kb_polls(id),

    customer_name text NOT NULL
        CHECK (
            char_length(customer_name)
            BETWEEN 2 AND 120
        ),

    answers jsonb NOT NULL
        CHECK (
            jsonb_typeof(answers) = 'object'
        ),

    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kb_poll_responses_poll
ON public.kb_poll_responses(poll_id);

ALTER TABLE public.kb_poll_responses
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.kb_poll_responses
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT
ON public.kb_poll_responses
TO service_role;

COMMIT;
