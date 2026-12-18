BEGIN;

CREATE TABLE public.kb_scanner_agents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL REFERENCES public.kb_profiles(id),
    username text NOT NULL UNIQUE,
    full_name text NOT NULL,
    auth_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id),
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.kb_scanner_events (
    agent_id uuid NOT NULL
        REFERENCES public.kb_scanner_agents(id) ON DELETE CASCADE,
    event_id uuid NOT NULL
        REFERENCES public.events(id) ON DELETE CASCADE,
    PRIMARY KEY(agent_id,event_id)
);

CREATE TABLE public.kb_scanner_sessions (
    token_hash text PRIMARY KEY,
    agent_id uuid NOT NULL
        REFERENCES public.kb_scanner_agents(id) ON DELETE CASCADE,
    expires_at bigint NOT NULL,
    last_seen timestamptz NOT NULL DEFAULT now(),
    device text
);

CREATE TABLE public.kb_scanner_activity (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id uuid NOT NULL
        REFERENCES public.kb_scanner_agents(id),
    ticket_code text NOT NULL REFERENCES public.tickets(code),
    event_id uuid NOT NULL REFERENCES public.events(id),
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.kb_scanner_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kb_scanner_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kb_scanner_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kb_scanner_activity ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
    public.kb_scanner_agents,
    public.kb_scanner_events,
    public.kb_scanner_sessions,
    public.kb_scanner_activity
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.kb_scanner_agents,
    public.kb_scanner_events,
    public.kb_scanner_sessions,
    public.kb_scanner_activity
TO service_role;

CREATE INDEX kb_scanner_owner_idx
ON public.kb_scanner_agents(owner_id);

CREATE INDEX kb_scanner_session_idx
ON public.kb_scanner_sessions(agent_id,expires_at);

CREATE FUNCTION public.kb_scanner_connect(
    p_agent uuid,
    p_hash text,
    p_device text
)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_owner uuid;
    v_count integer;
    v_now bigint;
BEGIN
    v_now := extract(epoch FROM now())::bigint;

    SELECT owner_id INTO v_owner
    FROM public.kb_scanner_agents
    WHERE id = p_agent;

    IF v_owner IS NULL THEN
        RETURN false;
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(v_owner::text,0)
    );

    IF NOT EXISTS (
        SELECT 1
        FROM public.kb_scanner_agents a
        JOIN public.kb_profiles p ON p.id = a.owner_id
        WHERE a.id = p_agent
          AND a.active AND p.active
    ) THEN
        RETURN false;
    END IF;

    DELETE FROM public.kb_scanner_sessions s
    USING public.kb_scanner_agents a
    WHERE s.agent_id = a.id
      AND a.owner_id = v_owner
      AND s.expires_at <= v_now;

    SELECT count(*) INTO v_count
    FROM public.kb_scanner_sessions s
    JOIN public.kb_scanner_agents a
      ON a.id = s.agent_id
    WHERE a.owner_id = v_owner
      AND a.active
      AND s.expires_at > v_now;

    IF v_count >= 3 THEN
        RETURN false;
    END IF;

    INSERT INTO public.kb_scanner_sessions(
        token_hash,agent_id,expires_at,device
    )
    VALUES (
        p_hash,p_agent,v_now + 28800,
        left(p_device,200)
    );

    RETURN true;
END;
$$;

CREATE FUNCTION public.kb_scanner_validate(
    p_hash text,
    p_code text
)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_agent uuid;
    v_owner uuid;
    v_event uuid;
BEGIN
    SELECT a.id,a.owner_id
    INTO v_agent,v_owner
    FROM public.kb_scanner_sessions s
    JOIN public.kb_scanner_agents a
      ON a.id = s.agent_id
    JOIN public.kb_profiles p
      ON p.id = a.owner_id
    WHERE s.token_hash = p_hash
      AND s.expires_at > extract(epoch FROM now())
      AND a.active
      AND p.active
    FOR UPDATE OF s,a,p;

    IF v_agent IS NULL THEN
        RETURN false;
    END IF;

    UPDATE public.tickets t
    SET status = 'used',
        used_at = now()
    FROM public.events e
    WHERE t.event_id = e.id
      AND e.owner_id = v_owner
      AND t.code = p_code
      AND t.status = 'sold'
      AND EXISTS (
          SELECT 1
          FROM public.kb_scanner_events se
          WHERE se.agent_id = v_agent
            AND se.event_id = e.id
      )
    RETURNING t.event_id INTO v_event;

    IF v_event IS NULL THEN
        RETURN false;
    END IF;

    INSERT INTO public.kb_scanner_activity(
        agent_id,ticket_code,event_id
    )
    VALUES(v_agent,p_code,v_event);

    UPDATE public.kb_scanner_sessions
    SET last_seen = now()
    WHERE token_hash = p_hash;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION
    public.kb_scanner_connect(uuid,text,text),
    public.kb_scanner_validate(text,text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.kb_scanner_connect(uuid,text,text),
    public.kb_scanner_validate(text,text)
TO service_role;

COMMIT;
