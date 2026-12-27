ALTER TABLE organization_settings
  ADD COLUMN IF NOT EXISTS voice_id text NOT NULL DEFAULT 'Elliot',
  ADD COLUMN IF NOT EXISTS model_name text NOT NULL DEFAULT 'gpt-4o-mini',
  ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS max_duration_seconds smallint NOT NULL DEFAULT 900,
  ADD COLUMN IF NOT EXISTS knowledge_dirty boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'organization_settings_max_duration_check'
  ) THEN
    ALTER TABLE organization_settings
      ADD CONSTRAINT organization_settings_max_duration_check
      CHECK (max_duration_seconds BETWEEN 60 AND 3600);
  END IF;
END $$;

ALTER TABLE faqs
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE calls
  ADD COLUMN IF NOT EXISTS notes text;

CREATE TABLE IF NOT EXISTS demo_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  company text NOT NULL,
  use_case text NOT NULL,
  message text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS demo_inquiries_created ON demo_inquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS demo_inquiries_email_time ON demo_inquiries(email, created_at DESC);
CREATE INDEX IF NOT EXISTS campaign_contacts_campaign_state ON campaign_contacts(campaign_id, state);
CREATE INDEX IF NOT EXISTS callbacks_org_status_due ON callbacks(org_id, status, due_at);
CREATE INDEX IF NOT EXISTS calls_org_status ON calls(org_id, status);
