-- ================================================================
--  NexCRM Pro - Complete Database Schema
--  Database: PostgreSQL (via Supabase)
--
--  HOW TO USE:
--  1. Go to https://supabase.com and create a free project
--  2. Click "SQL Editor" in the left sidebar
--  3. Paste this entire file and click "Run"
--  All tables, indexes, and security policies will be created.
-- ================================================================


-- ── EXTENSIONS ──────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";  -- For UUID generation


-- ================================================================
--  TABLE 1: users
--  Stores all CRM user accounts (salespeople, managers, admins)
-- ================================================================
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(20)  NOT NULL DEFAULT 'sales_rep'
                  CHECK (role IN ('admin', 'sales_manager', 'sales_rep', 'bdr')),
  avatar_url    TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  last_login    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE users IS 'CRM user accounts with role-based access';
COMMENT ON COLUMN users.role IS 'admin=full access, sales_manager=team view, sales_rep=own records, bdr=leads only';


-- ================================================================
--  TABLE 2: contacts
--  Stores all customers, leads, and prospects
-- ================================================================
CREATE TABLE IF NOT EXISTS contacts (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(150) NOT NULL,
  email       VARCHAR(150),
  phone       VARCHAR(30),
  company     VARCHAR(150),
  job_title   VARCHAR(100),
  status      VARCHAR(20) NOT NULL DEFAULT 'Prospect'
                CHECK (status IN ('Prospect', 'Active', 'Won', 'Lost', 'Inactive')),
  segment     VARCHAR(30) DEFAULT 'Other'
                CHECK (segment IN ('Enterprise', 'SaaS', 'Agency', 'Retail', 'Fintech', 'Other')),
  source      VARCHAR(50),                         -- e.g. "LinkedIn", "Referral", "Cold Email"
  notes       TEXT,
  owner_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contacts_owner    ON contacts(owner_id);
CREATE INDEX idx_contacts_status   ON contacts(status);
CREATE INDEX idx_contacts_company  ON contacts(company);
CREATE INDEX idx_contacts_email    ON contacts(email);

COMMENT ON TABLE contacts IS 'All CRM contacts - prospects, customers, leads';


-- ================================================================
--  TABLE 3: deals
--  Stores all sales deals/opportunities in the pipeline
-- ================================================================
CREATE TABLE IF NOT EXISTS deals (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name         VARCHAR(200) NOT NULL,
  value        NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (value >= 0),
  stage        VARCHAR(20) NOT NULL DEFAULT 'Lead'
                 CHECK (stage IN ('Lead', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')),
  probability  SMALLINT NOT NULL DEFAULT 20
                 CHECK (probability BETWEEN 0 AND 100),
  close_date   DATE,
  description  TEXT,
  contact_id   UUID REFERENCES contacts(id) ON DELETE SET NULL,
  owner_id     UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_deals_stage      ON deals(stage);
CREATE INDEX idx_deals_owner      ON deals(owner_id);
CREATE INDEX idx_deals_contact    ON deals(contact_id);
CREATE INDEX idx_deals_close_date ON deals(close_date);

COMMENT ON TABLE deals IS 'Sales pipeline deals/opportunities';


-- ================================================================
--  TABLE 4: activities
--  Logs all interactions: calls, emails, meetings, tasks
-- ================================================================
CREATE TABLE IF NOT EXISTS activities (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type        VARCHAR(20) NOT NULL
                CHECK (type IN ('call', 'email', 'meeting', 'task', 'note')),
  title       VARCHAR(200) NOT NULL,
  note        TEXT,
  activity_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_done     BOOLEAN NOT NULL DEFAULT false,
  done_at     TIMESTAMPTZ,
  deal_id     UUID REFERENCES deals(id) ON DELETE CASCADE,
  contact_id  UUID REFERENCES contacts(id) ON DELETE CASCADE,
  owner_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_activities_deal    ON activities(deal_id);
CREATE INDEX idx_activities_contact ON activities(contact_id);
CREATE INDEX idx_activities_owner   ON activities(owner_id);
CREATE INDEX idx_activities_date    ON activities(activity_date);
CREATE INDEX idx_activities_done    ON activities(is_done);

COMMENT ON TABLE activities IS 'All CRM activity logs: calls, emails, meetings, tasks';


-- ================================================================
--  TABLE 5: emails
--  Tracks email threads between users and contacts
-- ================================================================
CREATE TABLE IF NOT EXISTS emails (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject     VARCHAR(300) NOT NULL,
  body        TEXT,
  direction   VARCHAR(10) NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  is_read     BOOLEAN NOT NULL DEFAULT false,
  read_at     TIMESTAMPTZ,
  contact_id  UUID REFERENCES contacts(id) ON DELETE CASCADE,
  deal_id     UUID REFERENCES deals(id) ON DELETE SET NULL,
  sent_by     UUID REFERENCES users(id) ON DELETE SET NULL,
  sent_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_emails_contact   ON emails(contact_id);
CREATE INDEX idx_emails_deal      ON emails(deal_id);
CREATE INDEX idx_emails_sent_by   ON emails(sent_by);
CREATE INDEX idx_emails_direction ON emails(direction);
CREATE INDEX idx_emails_is_read   ON emails(is_read);

COMMENT ON TABLE emails IS 'Email communication history per contact/deal';


-- ================================================================
--  TABLE 6: reminders
--  Time-based reminders linked to deals and contacts
-- ================================================================
CREATE TABLE IF NOT EXISTS reminders (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title       VARCHAR(200) NOT NULL,
  due_date    DATE NOT NULL,
  due_time    TIME NOT NULL DEFAULT '09:00',
  priority    VARCHAR(10) NOT NULL DEFAULT 'medium'
                CHECK (priority IN ('low', 'medium', 'high')),
  is_done     BOOLEAN NOT NULL DEFAULT false,
  done_at     TIMESTAMPTZ,
  deal_id     UUID REFERENCES deals(id) ON DELETE CASCADE,
  contact_id  UUID REFERENCES contacts(id) ON DELETE CASCADE,
  owner_id    UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reminders_owner    ON reminders(owner_id);
CREATE INDEX idx_reminders_due_date ON reminders(due_date);
CREATE INDEX idx_reminders_priority ON reminders(priority);
CREATE INDEX idx_reminders_is_done  ON reminders(is_done);

COMMENT ON TABLE reminders IS 'Follow-up reminders with priority and due dates';


-- ================================================================
--  TABLE 7: deal_stage_history
--  Audit trail - records every time a deal changes stage
-- ================================================================
CREATE TABLE IF NOT EXISTS deal_stage_history (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  deal_id     UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  from_stage  VARCHAR(20),
  to_stage    VARCHAR(20) NOT NULL,
  changed_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stage_history_deal ON deal_stage_history(deal_id);

COMMENT ON TABLE deal_stage_history IS 'Audit log of deal stage changes for pipeline analytics';


-- ================================================================
--  AUTO-UPDATE updated_at TRIGGER
--  Automatically sets updated_at on every row update
-- ================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to all tables with updated_at
CREATE TRIGGER update_users_updated_at     BEFORE UPDATE ON users      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_contacts_updated_at  BEFORE UPDATE ON contacts   FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_deals_updated_at     BEFORE UPDATE ON deals      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_activities_updated_at BEFORE UPDATE ON activities FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_reminders_updated_at BEFORE UPDATE ON reminders  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- ================================================================
--  ROW LEVEL SECURITY (RLS)
--  Supabase security - users only see their own records
--  (Uses the anon key on the frontend safely)
-- ================================================================
ALTER TABLE users      ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts   ENABLE ROW LEVEL SECURITY;
ALTER TABLE deals      ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE emails     ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders  ENABLE ROW LEVEL SECURITY;

-- Users can read their own profile
CREATE POLICY "Users can view own profile"
  ON users FOR SELECT USING (auth.uid() = id);

-- Contacts: users see only contacts they own
CREATE POLICY "Users see own contacts"
  ON contacts FOR ALL USING (owner_id::text = auth.uid()::text);

-- Deals: users see only deals they own
CREATE POLICY "Users see own deals"
  ON deals FOR ALL USING (owner_id::text = auth.uid()::text);

-- Activities: users see only their activities
CREATE POLICY "Users see own activities"
  ON activities FOR ALL USING (owner_id::text = auth.uid()::text);

-- Emails: users see emails they sent
CREATE POLICY "Users see own emails"
  ON emails FOR ALL USING (sent_by::text = auth.uid()::text);

-- Reminders: users see only their reminders
CREATE POLICY "Users see own reminders"
  ON reminders FOR ALL USING (owner_id::text = auth.uid()::text);


-- ================================================================
--  SEED DATA - Sample records to test immediately
-- ================================================================

-- Sample admin user (password: nexcrm2026)
INSERT INTO users (name, email, password_hash, role) VALUES
  ('Alex Morgan',  'alex@nexcrm.io',   '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LeAYvNcZ6oL2BKSQK', 'sales_manager'),
  ('Jordan Lee',   'jordan@nexcrm.io', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LeAYvNcZ6oL2BKSQK', 'sales_rep'),
  ('Sam Rivera',   'sam@nexcrm.io',    '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LeAYvNcZ6oL2BKSQK', 'bdr')
ON CONFLICT (email) DO NOTHING;

-- Sample contacts
INSERT INTO contacts (name, email, phone, company, status, segment) VALUES
  ('Sara Mitchell', 'sara@acme.com',       '+1 555-0101', 'Acme Corp',       'Active',   'Enterprise'),
  ('James Okafor',  'james@techflow.io',   '+1 555-0102', 'TechFlow',        'Active',   'SaaS'),
  ('Lena Russo',    'lena@brightmedia.co', '+1 555-0103', 'Bright Media',    'Prospect', 'Agency'),
  ('David Chen',    'david@nexus.dev',     '+1 555-0104', 'Nexus Systems',   'Won',      'Enterprise'),
  ('Mia Thompson',  'mia@orbit.ai',        '+1 555-0105', 'Orbit Analytics', 'Active',   'SaaS')
ON CONFLICT DO NOTHING;
