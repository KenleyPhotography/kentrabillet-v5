BEGIN;

ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS poster_url text,
ADD COLUMN IF NOT EXISTS description text,
ADD COLUMN IF NOT EXISTS venue text,
ADD COLUMN IF NOT EXISTS event_date timestamptz;

CREATE TABLE IF NOT EXISTS public.kb_access_codes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_code text NOT NULL UNIQUE
        REFERENCES public.tickets(code) ON DELETE CASCADE,
    code_hash text NOT NULL UNIQUE
        CHECK (code_hash ~ '^[a-f0-9]{64}$'),
    status text NOT NULL DEFAULT 'available'
        CHECK (status IN ('available','used','revoked')),
    created_at timestamptz NOT NULL DEFAULT now(),
    used_at timestamptz
);

ALTER TABLE public.kb_access_codes
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.kb_access_codes
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.kb_access_codes TO service_role;

CREATE OR REPLACE FUNCTION public.kb_disable_access_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF OLD.status = 'available'
       AND NEW.status = 'sold' THEN

        UPDATE public.kb_access_codes
        SET status = 'used',
            used_at = now()
        WHERE ticket_code = NEW.code
          AND status = 'available';

    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS kb_ticket_access_status
ON public.tickets;

CREATE TRIGGER kb_ticket_access_status
AFTER UPDATE OF status ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.kb_disable_access_code();

CREATE OR REPLACE FUNCTION public.kb_claim_ticket(
    p_event uuid,
    p_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_ticket text;
BEGIN
    UPDATE public.tickets t
    SET status = 'sold',
        sold_at = now()
    FROM public.kb_access_codes a,
         public.events e,
         public.kb_profiles p
    WHERE a.ticket_code = t.code
      AND a.code_hash = p_hash
      AND a.status = 'available'
      AND t.status = 'available'
      AND t.event_id = p_event
      AND e.id = t.event_id
      AND e.is_public = true
      AND p.id = e.owner_id
      AND p.active = true
    RETURNING t.code INTO v_ticket;

    IF v_ticket IS NULL THEN
        RETURN NULL;
    END IF;

    RETURN jsonb_build_object(
        'ticket_code', v_ticket,
        'event_id', p_event,
        'status', 'sold',
        'payment_verified', false
    );
END;
$$;

REVOKE ALL ON FUNCTION
public.kb_claim_ticket(uuid,text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.kb_claim_ticket(uuid,text)
TO service_role;

REVOKE ALL ON FUNCTION
public.kb_disable_access_code()
FROM PUBLIC, anon, authenticated;

COMMIT;
