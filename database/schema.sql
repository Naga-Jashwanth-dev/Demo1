CREATE TABLE IF NOT EXISTS user_profiles (
  user_id uuid PRIMARY KEY,
  phone_number text NOT NULL,
  gender text,
  profile_image_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS gender text;

CREATE TABLE IF NOT EXISTS chat_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL DEFAULT 'New chat',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  is_pinned boolean NOT NULL DEFAULT false
);

ALTER TABLE public.chat_conversations
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS chat_conversations_user_updated_idx
  ON chat_conversations (user_id, updated_at);

CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text NOT NULL,
  content text NOT NULL,
  attachment_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chat_messages_conversation_created_idx
  ON chat_messages (conversation_id, created_at);

CREATE TABLE IF NOT EXISTS agent_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  conversation_id uuid,
  message_id uuid,
  event_type text NOT NULL,
  status text NOT NULL DEFAULT 'completed',
  summary text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS agent_activity_user_created_idx
  ON agent_activity (user_id, created_at);

CREATE TABLE IF NOT EXISTS candidate_portfolios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  title text NOT NULL,
  theme_color text NOT NULL DEFAULT '#b85e42',
  location text,
  summary text NOT NULL,
  experience jsonb NOT NULL DEFAULT '[]'::jsonb,
  skills jsonb NOT NULL DEFAULT '[]'::jsonb,
  education jsonb NOT NULL DEFAULT '[]'::jsonb,
  highlights jsonb NOT NULL DEFAULT '[]'::jsonb,
  photo_path text,
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS candidate_portfolios_owner_created_idx
  ON candidate_portfolios (owner_user_id, created_at);

CREATE TABLE IF NOT EXISTS portfolio_templates (
  slug text PRIMARY KEY,
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  layout_style text NOT NULL CHECK (layout_style IN ('editorial', 'minimal', 'modern')),
  available_plans jsonb NOT NULL DEFAULT '["FREE", "GO", "PRO", "PREMIUM"]'::jsonb CHECK (jsonb_typeof(available_plans) = 'array'),
  enabled_for_new_portfolios boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS resumes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL,
  created_by_user_id uuid NOT NULL,
  title text NOT NULL DEFAULT 'Untitled resume',
  content jsonb NOT NULL,
  job_description text,
  ats_score integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS resumes_owner_updated_idx
  ON resumes (owner_user_id, updated_at);
