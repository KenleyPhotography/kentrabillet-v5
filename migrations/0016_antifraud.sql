BEGIN;

CREATE OR REPLACE FUNCTION public.kb_protect_used_ticket()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF OLD.status = 'used' AND (
        NEW.status IS DISTINCT FROM OLD.status
        OR NEW.used_at IS DISTINCT FROM OLD.used_at
    ) THEN
        RAISE EXCEPTION 'Billet deja utilise';
    END IF;

    IF NEW.status = 'used'
       AND OLD.status <> 'used' THEN

        IF OLD.status <> 'sold' THEN
            RAISE EXCEPTION 'Billet non vendu';
        END IF;

        NEW.used_at := now();
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS kb_protect_used_ticket
ON public.tickets;

CREATE TRIGGER kb_protect_used_ticket
BEFORE UPDATE ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.kb_protect_used_ticket();

COMMIT;
