BEGIN;

CREATE OR REPLACE FUNCTION public.kb_approve_purchase(
    p_owner uuid,
    p_request uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_request public.kb_purchase_requests%ROWTYPE;
    v_code text;
BEGIN
    SELECT r.*
    INTO v_request
    FROM public.kb_purchase_requests r
    JOIN public.events e ON e.id = r.event_id
    JOIN public.kb_profiles p ON p.id = r.owner_id
    WHERE r.id = p_request
      AND r.owner_id = p_owner
      AND e.owner_id = p_owner
      AND p.active = true
    FOR UPDATE OF r;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'error', 'Demande introuvable'
        );
    END IF;

    IF v_request.status = 'approved' THEN
        RETURN jsonb_build_object(
            'status', 'approved',
            'ticket_code', v_request.ticket_code,
            'already_approved', true
        );
    END IF;

    IF v_request.status <> 'pending' THEN
        RETURN jsonb_build_object(
            'error', 'Demande non disponible'
        );
    END IF;

    SELECT code
    INTO v_code
    FROM public.tickets
    WHERE event_id = v_request.event_id
      AND status = 'available'
      AND price = v_request.amount
    ORDER BY created_at, code
    LIMIT 1
    FOR UPDATE SKIP LOCKED;

    IF v_code IS NULL THEN
        RETURN jsonb_build_object(
            'error', 'Aucun billet disponible'
        );
    END IF;

    UPDATE public.tickets
    SET status = 'sold',
        sold_at = now(),
        customer_name = v_request.customer_name,
        customer_phone = v_request.customer_whatsapp
    WHERE code = v_code
      AND status = 'available';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Billet indisponible';
    END IF;

    UPDATE public.kb_purchase_requests
    SET status = 'approved',
        ticket_code = v_code,
        verified_at = now(),
        email_status = 'pending'
    WHERE id = p_request;

    RETURN jsonb_build_object(
        'status', 'approved',
        'ticket_code', v_code,
        'request_id', p_request,
        'email', v_request.customer_email,
        'whatsapp', v_request.customer_whatsapp,
        'customer_name', v_request.customer_name,
        'event_id', v_request.event_id
    );
END;
$$;

REVOKE ALL ON FUNCTION
public.kb_approve_purchase(uuid, uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.kb_approve_purchase(uuid, uuid)
TO service_role;

COMMIT;
