CREATE TABLE IF NOT EXISTS user_profiles (
  user_id uuid PRIMARY KEY,
  phone_number text NOT NULL,
  gender text,
  profile_image_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS gender text;

CREATE TABLE IF NOT EXISTS generated_apps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  prompt text NOT NULL,
  v0_chat_id text NOT NULL,
  v0_message_id text,
  deployment_id text,
  deployment_url text,
  status text NOT NULL DEFAULT 'generating',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS generated_apps_user_created_idx
  ON generated_apps (user_id, created_at);

CREATE TABLE IF NOT EXISTS app_builder_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  prompt text NOT NULL,
  deployment_url text NOT NULL,
  status text NOT NULL DEFAULT 'ready',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS app_builder_history_user_created_idx
  ON app_builder_history (user_id, created_at DESC);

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
  template_slug text NOT NULL DEFAULT 'editorial',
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

ALTER TABLE public.candidate_portfolios ADD COLUMN IF NOT EXISTS template_slug text NOT NULL DEFAULT 'editorial';
ALTER TABLE public.candidate_portfolios ADD COLUMN IF NOT EXISTS request_id text;
CREATE UNIQUE INDEX IF NOT EXISTS candidate_portfolios_request_idx ON public.candidate_portfolios (owner_user_id, request_id) WHERE request_id IS NOT NULL;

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

INSERT INTO portfolio_templates (slug, name, description, layout_style, available_plans, enabled_for_new_portfolios) VALUES
  ('editorial', 'Editorial', 'Warm, typography-led layout with a portrait hero, career timeline, and structured sections for every resume detail.', 'editorial', '["FREE", "GO", "PRO", "PREMIUM"]'::jsonb, true),
  ('modern', 'Modern', 'Bright, modern layout with a sticky profile header, skill cards, filterable projects and credentials, an education timeline, and a compose-email contact panel.', 'modern', '["GO", "PRO", "PREMIUM"]'::jsonb, true),
  ('neural-core', 'Neural Core', 'Dark, space-themed 3D portfolio with a rotating neural core, filterable projects, searchable credentials, skills tabs, and a contact panel.', 'modern', '["PRO", "PREMIUM"]'::jsonb, true)
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS resumes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL,
  created_by_user_id uuid NOT NULL,
  title text NOT NULL DEFAULT 'Untitled resume',
  template text NOT NULL DEFAULT 'modern',
  content jsonb NOT NULL,
  job_description text,
  ats_score integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
  );

ALTER TABLE public.resumes ADD COLUMN IF NOT EXISTS template text NOT NULL DEFAULT 'modern';

CREATE TABLE IF NOT EXISTS resume_templates (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  generation_guidance text NOT NULL DEFAULT '',
  available_plans jsonb NOT NULL DEFAULT '["FREE", "GO", "PRO", "PREMIUM"]'::jsonb CHECK (jsonb_typeof(available_plans) = 'array'),
  enabled_for_new_resumes boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO resume_templates (id, name, description, generation_guidance, available_plans, enabled_for_new_resumes) VALUES
  ('classic', 'Classic Professional', 'Timeless, structured layout', 'Use a formal, chronological structure with one focused summary paragraph and three to four achievement lines per role.', '["FREE", "GO", "PRO", "PREMIUM"]'::jsonb, true),
  ('modern', 'Modern Minimal', 'Clean, contemporary style', 'Keep the summary concise, lead each role with impact, and group skills into short, scannable terms.', '["FREE", "GO", "PRO", "PREMIUM"]'::jsonb, true),
  ('fresher', 'Fresher Professional', 'Simple format for early careers', 'Lead with education, projects and internships, keep the summary to two or three sentences, and highlight transferable skills.', '["FREE", "GO", "PRO", "PREMIUM"]'::jsonb, true),
  ('consultant', 'Business Consultant', 'Dark sidebar with contact, education and expertise', 'The layout renders contact details, education and short expertise terms in a dark sidebar, and the profile summary plus work experience in the main column. Keep the summary to three to five sentences, keep each education entry compact (degree, institution, year), keep the expertise list to short terms (at most eight), and write each role as a paragraph of two to four sentences.', '["FREE", "GO", "PRO", "PREMIUM"]'::jsonb, true),
  ('ats', 'ATS Professional', 'Monochrome ATS layout with a centred header', 'The layout renders a centred header, an About Me paragraph, an Area of Expertise grid of short phrases, Professional Experience and Education with date ranges, then Additional Information. Return each experience description as newline-separated achievement bullets, keep expertise terms short and keyword-focused, and keep the summary to three or four sentences.', '["FREE", "GO", "PRO", "PREMIUM"]'::jsonb, true)
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS resumes_owner_updated_idx
  ON resumes (owner_user_id, updated_at);

CREATE TABLE IF NOT EXISTS membership_plans (
  code text PRIMARY KEY,
  display_name text NOT NULL,
  description text NOT NULL DEFAULT '',
  monthly_price numeric(10, 2),
  yearly_price numeric(10, 2),
  currency text NOT NULL DEFAULT 'INR',
  monthly_chat_limit integer NOT NULL,
  monthly_portfolio_limit integer NOT NULL,
  monthly_document_limit integer NOT NULL,
  monthly_image_limit integer NOT NULL,
  monthly_resume_limit integer NOT NULL DEFAULT 0,
  monthly_app_limit integer NOT NULL DEFAULT 0,
  allow_ai_chat boolean NOT NULL DEFAULT false,
  allow_app_builder boolean NOT NULL DEFAULT false,
  allow_portfolio_builder boolean NOT NULL DEFAULT false,
  allow_document_analysis boolean NOT NULL DEFAULT false,
  allow_image_generation boolean NOT NULL DEFAULT false,
  allow_file_uploads boolean NOT NULL DEFAULT false,
  allow_advanced_models boolean NOT NULL DEFAULT false,
  allow_agent_tools boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.membership_plans ADD COLUMN IF NOT EXISTS monthly_app_limit integer NOT NULL DEFAULT 0;
ALTER TABLE public.membership_plans ADD COLUMN IF NOT EXISTS allow_app_builder boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  plan_code text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  billing_interval text NOT NULL DEFAULT 'manual',
  razorpay_subscription_id text,
  stripe_customer_id text,
  stripe_subscription_id text,
  updated_by_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS memberships_plan_status_idx
  ON memberships (plan_code, status);

CREATE TABLE IF NOT EXISTS membership_usage (
  user_id uuid NOT NULL,
  period_start date NOT NULL,
  metric text NOT NULL,
  usage_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, period_start, metric)
);

CREATE TABLE IF NOT EXISTS razorpay_plan_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_code text NOT NULL,
  billing_interval text NOT NULL,
  amount_minor bigint NOT NULL,
  currency text NOT NULL,
  razorpay_plan_id text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (plan_code, billing_interval, amount_minor, currency)
);

INSERT INTO membership_plans (
  code, display_name, description, monthly_price, yearly_price, currency,
  monthly_chat_limit, monthly_portfolio_limit, monthly_document_limit, monthly_image_limit, monthly_resume_limit, monthly_app_limit,
  allow_ai_chat, allow_app_builder, allow_portfolio_builder, allow_document_analysis, allow_image_generation,
  allow_file_uploads, allow_advanced_models, allow_agent_tools, is_active
) VALUES
  ('FREE', 'FREE', 'Free membership with essential AI chat and portfolio access.', 0, 0, 'INR', 100, 1, 8, 0, 1, 1, true, true, true, true, true, true, false, false, true),
  ('GO', 'GO', 'Core AI chat and portfolio tools for getting started.', 29, 348, 'INR', 100, 5, 15, 0, 5, 3, true, true, true, true, true, true, false, false, true),
  ('PRO', 'PRO', 'Advanced AI models, file uploads, and document analysis.', 119, 1428, 'INR', 1000, 12, 40, 100, 12, 10, true, true, true, true, true, true, true, true, true),
  ('PREMIUM', 'PREMIUM', 'Expanded limits and full access to the Infinity Coders AI workspace.', 399, 4788, 'INR', 5000, 100, 500, 500, 100, 25, true, true, true, true, true, true, true, true, true)
ON CONFLICT (code) DO NOTHING;

UPDATE public.membership_plans
SET allow_ai_chat = true,
    allow_app_builder = true,
    allow_portfolio_builder = true,
    allow_document_analysis = true,
    allow_image_generation = true,
    allow_file_uploads = true,
    allow_advanced_models = CASE WHEN code IN ('FREE', 'GO') THEN false ELSE true END,
    allow_agent_tools = CASE WHEN code IN ('FREE', 'GO') THEN false ELSE true END,
    is_active = code <> 'PREMIUM',
    updated_at = now()
WHERE code IN ('FREE', 'GO', 'PRO', 'PREMIUM');

UPDATE public.membership_plans
SET monthly_app_limit = CASE code WHEN 'FREE' THEN 1 WHEN 'GO' THEN 3 WHEN 'PRO' THEN 10 WHEN 'PREMIUM' THEN 25 END,
    allow_app_builder = true,
    updated_at = now()
WHERE code IN ('FREE', 'GO', 'PRO', 'PREMIUM')
  AND monthly_app_limit = 0
  AND allow_app_builder = false;

-- Dashboard feedback submitted from the Feedback & FAQ panel.
CREATE TABLE IF NOT EXISTS public.feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  name text,
  email text,
  category text NOT NULL,
  rating integer,
  message text NOT NULL,
  page text,
  delivery_status text NOT NULL DEFAULT 'pending',
  provider_email_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS feedback_created_at_idx ON public.feedback (created_at DESC);
