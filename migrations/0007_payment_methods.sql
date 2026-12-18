BEGIN;

CREATE TABLE IF NOT EXISTS public.kb_payment_methods (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL REFERENCES public.kb_profiles(id),
    provider text NOT NULL CHECK (
        provider IN ('moncash','natcash')
    ),
    account_name text NOT NULL,
    phone text NOT NULL,
    active boolean NOT NULL DEFAULT false,
    UNIQUE(owner_id,provider)
);

ALTER TABLE public.kb_payment_methods
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.kb_payment_methods
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.kb_payment_methods
TO service_role;

COMMIT;
