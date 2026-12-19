BEGIN;

CREATE TABLE IF NOT EXISTS public.kb_purchase_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL REFERENCES public.kb_profiles(id),
    event_id uuid NOT NULL REFERENCES public.events(id),

    customer_name text NOT NULL,
    customer_email text NOT NULL,
    customer_whatsapp text NOT NULL,

    provider text NOT NULL
        CHECK (provider IN ('moncash', 'natcash')),

    payer_phone text NOT NULL
        CHECK (payer_phone ~ '^[+]509[0-9]{8}$'),

    reference text NOT NULL
        CHECK (length(trim(reference)) BETWEEN 4 AND 100),

    amount integer NOT NULL CHECK (amount >= 0),

    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),

    ticket_code text UNIQUE REFERENCES public.tickets(code),

    created_at timestamptz NOT NULL DEFAULT now(),
    verified_at timestamptz,

    email_status text NOT NULL DEFAULT 'pending'
        CHECK (email_status IN ('pending', 'sent', 'failed')),

    email_sent_at timestamptz,
    email_message_id text
);

CREATE UNIQUE INDEX IF NOT EXISTS kb_purchase_reference_unique
ON public.kb_purchase_requests (
    provider,
    upper(trim(reference))
)
WHERE status IN ('pending', 'approved');

CREATE INDEX IF NOT EXISTS kb_purchase_owner_status
ON public.kb_purchase_requests(owner_id, status, created_at DESC);

ALTER TABLE public.kb_purchase_requests
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.kb_purchase_requests
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE
ON public.kb_purchase_requests TO service_role;

COMMIT;
