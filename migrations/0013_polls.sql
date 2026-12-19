BEGIN;

CREATE TABLE IF NOT EXISTS public.kb_polls (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id uuid NOT NULL REFERENCES public.events(id),
    owner_id uuid NOT NULL REFERENCES public.kb_profiles(id),
    question text NOT NULL CHECK (
        char_length(question) BETWEEN 5 AND 300
    ),
    options jsonb NOT NULL CHECK (
        jsonb_typeof(options) = 'array'
        AND jsonb_array_length(options) BETWEEN 2 AND 8
    ),
    active boolean NOT NULL DEFAULT true,
    visible boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.kb_poll_votes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id uuid NOT NULL REFERENCES public.kb_polls(id),
    customer_name text NOT NULL,
    answer integer NOT NULL CHECK (answer BETWEEN 0 AND 7),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kb_polls_owner
ON public.kb_polls(owner_id,event_id);

CREATE INDEX IF NOT EXISTS kb_poll_votes_poll
ON public.kb_poll_votes(poll_id);

ALTER TABLE public.kb_polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kb_poll_votes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.kb_polls,public.kb_poll_votes
FROM PUBLIC,anon,authenticated;

GRANT SELECT,INSERT,UPDATE ON public.kb_polls
TO service_role;

GRANT SELECT,INSERT ON public.kb_poll_votes
TO service_role;

CREATE OR REPLACE FUNCTION public.kb_submit_vote(
    p_poll uuid,
    p_name text,
    p_answer integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_poll public.kb_polls%ROWTYPE;
BEGIN
    SELECT p.* INTO v_poll
    FROM public.kb_polls p
    JOIN public.events e ON e.id=p.event_id
    JOIN public.kb_profiles u ON u.id=p.owner_id
    WHERE p.id=p_poll
      AND p.active=true
      AND e.is_public=true
      AND e.owner_id=p.owner_id
      AND u.active=true
    FOR UPDATE OF p;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('error','Sondage ferme');
    END IF;

    IF p_name IS NULL OR
       char_length(trim(p_name)) NOT BETWEEN 2 AND 120
       OR p_answer IS NULL OR p_answer < 0
       OR p_answer >= jsonb_array_length(v_poll.options)
    THEN
        RETURN jsonb_build_object('error','Reponse invalide');
    END IF;

    INSERT INTO public.kb_poll_votes(
        poll_id,customer_name,answer
    ) VALUES (
        p_poll,trim(p_name),p_answer
    );

    INSERT INTO public.kb_feedback(
        event_id,owner_id,customer_name,category,message
    ) VALUES (
        v_poll.event_id,
        v_poll.owner_id,
        trim(p_name),
        'autre',
        'SONDAGE : ' || v_poll.question ||
        E'\nReponse : ' || (v_poll.options ->> p_answer)
    );

    RETURN jsonb_build_object('ok',true);
END;
$$;

REVOKE ALL ON FUNCTION public.kb_submit_vote(uuid,text,integer)
FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION public.kb_submit_vote(uuid,text,integer)
TO service_role;

COMMIT;
