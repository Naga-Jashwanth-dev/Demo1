BEGIN;

CREATE TABLE IF NOT EXISTS public.app_users (
  id uuid PRIMARY KEY,
  clerk_user_id text UNIQUE,
  name text NOT NULL,
  email text NOT NULL,
  email_verified boolean NOT NULL DEFAULT false,
  image text,
  role text NOT NULL DEFAULT 'user',
  banned boolean NOT NULL DEFAULT false,
  ban_reason text,
  ban_expires timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.app_users (
  id,
  name,
  email,
  email_verified,
  image,
  role,
  banned,
  ban_reason,
  ban_expires,
  created_at,
  updated_at
)
SELECT
  id,
  name,
  email,
  COALESCE("emailVerified", false),
  image,
  COALESCE(role, 'user'),
  COALESCE(banned, false),
  "banReason",
  "banExpires",
  "createdAt",
  "updatedAt"
FROM neon_auth."user"
ON CONFLICT (id) DO NOTHING;

COMMIT;
