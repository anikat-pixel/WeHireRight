-- =============================================================================
-- WeHireRight Recruitment CRM – Complete Database Schema
-- =============================================================================
-- Run this entire file in: Supabase Dashboard → SQL Editor → New query → Run
--
-- Includes: extensions, enums, tables, functions, triggers, RLS policies,
--           indexes, realtime, cron helper, and seed data.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 0. Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enable pg_cron from Dashboard → Database → Extensions if you want scheduled reminders

-- ---------------------------------------------------------------------------
-- 1. Custom types
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM (
    'founder',
    'client_relationship_manager',
    'candidate_relationship_manager',
    'recruiter',
    'freelancer'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.candidate_status AS ENUM (
    'applied',
    'screening',
    'interview_scheduled',
    'interview_completed',
    'selected',
    'rejected',
    'joined'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Utility functions
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_user_role(
  p_email TEXT,
  p_role public.user_role,
  p_full_name TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET
    role = p_role,
    full_name = COALESCE(p_full_name, full_name),
    updated_at = NOW()
  WHERE email = p_email;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No profile found for email: %', p_email;
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Tables
-- ---------------------------------------------------------------------------

-- Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  role public.user_role NOT NULL DEFAULT 'recruiter',
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Company branding / settings (single-row config)
CREATE TABLE IF NOT EXISTS public.company_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT NOT NULL DEFAULT 'WeHireRight',
  company_logo_url TEXT,
  branding_color TEXT NOT NULL DEFAULT '#2563eb',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER company_settings_set_updated_at
  BEFORE UPDATE ON public.company_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Clients
CREATE TABLE IF NOT EXISTS public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  open_positions INTEGER NOT NULL DEFAULT 0 CHECK (open_positions >= 0),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER clients_set_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Jobs
CREATE TABLE IF NOT EXISTS public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  company TEXT NOT NULL,
  role TEXT NOT NULL,
  salary TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER jobs_set_updated_at
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Job ↔ Recruiter assignments (many-to-many)
CREATE TABLE IF NOT EXISTS public.job_recruiters (
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  recruiter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (job_id, recruiter_id)
);

-- Candidates
CREATE TABLE IF NOT EXISTS public.candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  mobile TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  position TEXT NOT NULL DEFAULT '',
  experience TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  recruiter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  interview_date DATE,
  status public.candidate_status NOT NULL DEFAULT 'applied',
  remarks TEXT NOT NULL DEFAULT '',
  revenue NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (revenue >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER candidates_set_updated_at
  BEFORE UPDATE ON public.candidates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  read BOOLEAN NOT NULL DEFAULT FALSE,
  related_candidate_id UUID REFERENCES public.candidates(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 4. Auth trigger – auto-create profile on signup
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.user_role;
BEGIN
  BEGIN
    v_role := COALESCE(
      (NEW.raw_user_meta_data->>'role')::public.user_role,
      'recruiter'::public.user_role
    );
  EXCEPTION WHEN OTHERS THEN
    v_role := 'recruiter';
  END;

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    v_role
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 5. Business logic triggers
-- ---------------------------------------------------------------------------

-- Notify recruiter when candidate status changes
CREATE OR REPLACE FUNCTION public.notify_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.notifications (user_id, title, message, type, related_candidate_id)
    VALUES (
      NEW.recruiter_id,
      'Candidate Status Updated',
      NEW.name || ' status changed to ' || replace(NEW.status::text, '_', ' '),
      'status_update',
      NEW.id
    );

    -- Also notify founder
    INSERT INTO public.notifications (user_id, title, message, type, related_candidate_id)
    SELECT
      p.id,
      'Candidate Status Updated',
      NEW.name || ' (' || rp.full_name || ') → ' || replace(NEW.status::text, '_', ' '),
      'status_update',
      NEW.id
    FROM public.profiles p
    CROSS JOIN public.profiles rp
    WHERE p.role = 'founder'
      AND rp.id = NEW.recruiter_id
      AND p.id <> NEW.recruiter_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_candidate_status_change ON public.candidates;
CREATE TRIGGER on_candidate_status_change
  AFTER UPDATE ON public.candidates
  FOR EACH ROW EXECUTE FUNCTION public.notify_status_change();

-- Interview reminder batch function (run daily via pg_cron or manually)
CREATE OR REPLACE FUNCTION public.notify_interview_reminder()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER := 0;
BEGIN
  INSERT INTO public.notifications (user_id, title, message, type, related_candidate_id)
  SELECT
    c.recruiter_id,
    'Interview Reminder',
    'Interview scheduled tomorrow for ' || c.name || ' at ' || COALESCE(NULLIF(c.company, ''), 'TBD'),
    'interview_reminder',
    c.id
  FROM public.candidates c
  WHERE c.interview_date = (CURRENT_DATE + INTERVAL '1 day')::date
    AND c.status IN ('interview_scheduled', 'screening')
    AND NOT EXISTS (
      SELECT 1 FROM public.notifications n
      WHERE n.related_candidate_id = c.id
        AND n.type = 'interview_reminder'
        AND n.created_at::date = CURRENT_DATE
    );

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- 6. Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_clients_company ON public.clients(company_name);
CREATE INDEX IF NOT EXISTS idx_jobs_client ON public.jobs(client_id);
CREATE INDEX IF NOT EXISTS idx_jobs_company ON public.jobs(company);
CREATE INDEX IF NOT EXISTS idx_job_recruiters_recruiter ON public.job_recruiters(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_candidates_recruiter ON public.candidates(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_candidates_status ON public.candidates(status);
CREATE INDEX IF NOT EXISTS idx_candidates_interview_date ON public.candidates(interview_date);
CREATE INDEX IF NOT EXISTS idx_candidates_created_at ON public.candidates(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

-- ---------------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_recruiters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Founder can view all profiles" ON public.profiles;
CREATE POLICY "Founder can view all profiles"
  ON public.profiles FOR SELECT
  USING (public.get_user_role() = 'founder');

DROP POLICY IF EXISTS "Managers can view team profiles" ON public.profiles;
CREATE POLICY "Managers can view team profiles"
  ON public.profiles FOR SELECT
  USING (
    public.get_user_role() IN (
      'founder',
      'client_relationship_manager',
      'candidate_relationship_manager'
    )
  );

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Founder can update all profiles" ON public.profiles;
CREATE POLICY "Founder can update all profiles"
  ON public.profiles FOR UPDATE
  USING (public.get_user_role() = 'founder');

-- Company settings
DROP POLICY IF EXISTS "Authenticated users can read settings" ON public.company_settings;
CREATE POLICY "Authenticated users can read settings"
  ON public.company_settings FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Founder can update settings" ON public.company_settings;
CREATE POLICY "Founder can update settings"
  ON public.company_settings FOR UPDATE
  USING (public.get_user_role() = 'founder');

DROP POLICY IF EXISTS "Founder can insert settings" ON public.company_settings;
CREATE POLICY "Founder can insert settings"
  ON public.company_settings FOR INSERT
  WITH CHECK (public.get_user_role() = 'founder');

-- Clients
DROP POLICY IF EXISTS "CRM and founder manage clients" ON public.clients;
CREATE POLICY "CRM and founder manage clients"
  ON public.clients FOR ALL
  USING (public.get_user_role() IN ('founder', 'client_relationship_manager'))
  WITH CHECK (public.get_user_role() IN ('founder', 'client_relationship_manager'));

DROP POLICY IF EXISTS "Others can view clients" ON public.clients;
CREATE POLICY "Others can view clients"
  ON public.clients FOR SELECT
  USING (
    public.get_user_role() IN (
      'founder',
      'client_relationship_manager',
      'candidate_relationship_manager',
      'recruiter',
      'freelancer'
    )
  );

-- Jobs
DROP POLICY IF EXISTS "CRM and founder manage jobs" ON public.jobs;
CREATE POLICY "CRM and founder manage jobs"
  ON public.jobs FOR ALL
  USING (public.get_user_role() IN ('founder', 'client_relationship_manager'))
  WITH CHECK (public.get_user_role() IN ('founder', 'client_relationship_manager'));

DROP POLICY IF EXISTS "Team and assigned recruiters view jobs" ON public.jobs;
CREATE POLICY "Team and assigned recruiters view jobs"
  ON public.jobs FOR SELECT
  USING (
    public.get_user_role() IN (
      'founder',
      'client_relationship_manager',
      'candidate_relationship_manager'
    )
    OR EXISTS (
      SELECT 1 FROM public.job_recruiters jr
      WHERE jr.job_id = jobs.id AND jr.recruiter_id = auth.uid()
    )
  );

-- Job recruiters
DROP POLICY IF EXISTS "CRM and founder manage job assignments" ON public.job_recruiters;
CREATE POLICY "CRM and founder manage job assignments"
  ON public.job_recruiters FOR ALL
  USING (public.get_user_role() IN ('founder', 'client_relationship_manager'))
  WITH CHECK (public.get_user_role() IN ('founder', 'client_relationship_manager'));

DROP POLICY IF EXISTS "Recruiters view own assignments" ON public.job_recruiters;
CREATE POLICY "Recruiters view own assignments"
  ON public.job_recruiters FOR SELECT
  USING (
    recruiter_id = auth.uid()
    OR public.get_user_role() IN (
      'founder',
      'client_relationship_manager',
      'candidate_relationship_manager'
    )
  );

-- Candidates
DROP POLICY IF EXISTS "Leadership view all candidates" ON public.candidates;
CREATE POLICY "Leadership view all candidates"
  ON public.candidates FOR SELECT
  USING (
    public.get_user_role() IN (
      'founder',
      'client_relationship_manager',
      'candidate_relationship_manager'
    )
  );

DROP POLICY IF EXISTS "Recruiters view own candidates" ON public.candidates;
CREATE POLICY "Recruiters view own candidates"
  ON public.candidates FOR SELECT
  USING (
    recruiter_id = auth.uid()
    AND public.get_user_role() IN ('recruiter', 'freelancer')
  );

DROP POLICY IF EXISTS "Authorized roles insert candidates" ON public.candidates;
CREATE POLICY "Authorized roles insert candidates"
  ON public.candidates FOR INSERT
  WITH CHECK (
    (
      recruiter_id = auth.uid()
      AND public.get_user_role() IN ('recruiter', 'freelancer')
    )
    OR public.get_user_role() IN ('founder', 'candidate_relationship_manager')
  );

DROP POLICY IF EXISTS "Authorized roles update candidates" ON public.candidates;
CREATE POLICY "Authorized roles update candidates"
  ON public.candidates FOR UPDATE
  USING (
    (
      recruiter_id = auth.uid()
      AND public.get_user_role() IN ('recruiter', 'freelancer')
    )
    OR public.get_user_role() IN ('founder', 'candidate_relationship_manager')
  );

DROP POLICY IF EXISTS "Founder delete candidates" ON public.candidates;
CREATE POLICY "Founder delete candidates"
  ON public.candidates FOR DELETE
  USING (public.get_user_role() = 'founder');

-- Notifications
DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
CREATE POLICY "Users view own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Direct client inserts blocked; triggers/functions use SECURITY DEFINER
DROP POLICY IF EXISTS "Block direct notification inserts" ON public.notifications;
CREATE POLICY "Block direct notification inserts"
  ON public.notifications FOR INSERT
  WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- 8. Realtime (live notification updates in the app)
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ---------------------------------------------------------------------------
-- 9. Seed data – company settings & clients
-- ---------------------------------------------------------------------------
INSERT INTO public.company_settings (company_name, branding_color)
SELECT 'WeHireRight', '#2563eb'
WHERE NOT EXISTS (SELECT 1 FROM public.company_settings LIMIT 1);

-- Only insert clients if table is empty
INSERT INTO public.clients (company_name, contact_person, email, phone, open_positions)
SELECT * FROM (VALUES
  ('TechCorp Inc',       'Sarah Johnson',  'sarah@techcorp.com',       '+1-555-0101', 5),
  ('Global Finance Ltd', 'Michael Chen',   'mchen@globalfinance.com',  '+1-555-0102', 3),
  ('HealthPlus Medical', 'Emily Davis',    'emily@healthplus.com',     '+1-555-0103', 8),
  ('NovaRetail Group',   'James Wilson',   'jwilson@novaretail.com',   '+1-555-0104', 2),
  ('CloudScale Systems', 'Priya Sharma',   'priya@cloudscale.io',      '+1-555-0105', 6)
) AS v(company_name, contact_person, email, phone, open_positions)
WHERE NOT EXISTS (SELECT 1 FROM public.clients LIMIT 1);

-- Seed jobs linked to clients (by company name lookup)
INSERT INTO public.jobs (client_id, company, role, salary, location, description)
SELECT
  c.id,
  c.company_name,
  j.role,
  j.salary,
  j.location,
  j.description
FROM (VALUES
  ('TechCorp Inc',       'Senior React Developer',   '$120,000 – $150,000', 'Remote',        'Build scalable front-end apps with React and TypeScript.'),
  ('TechCorp Inc',       'DevOps Engineer',          '$110,000 – $140,000', 'New York, NY',  'Manage CI/CD pipelines and AWS infrastructure.'),
  ('Global Finance Ltd', 'Financial Analyst',        '$85,000 – $105,000',  'Chicago, IL',   'Analyze market trends and prepare investment reports.'),
  ('HealthPlus Medical', 'Registered Nurse',         '$70,000 – $90,000',   'Boston, MA',    'Provide patient care in a fast-paced hospital environment.'),
  ('CloudScale Systems', 'Solutions Architect',      '$140,000 – $180,000', 'San Francisco', 'Design cloud-native solutions for enterprise clients.')
) AS j(company_name, role, salary, location, description)
JOIN public.clients c ON c.company_name = j.company_name
WHERE NOT EXISTS (SELECT 1 FROM public.jobs LIMIT 1);

-- ---------------------------------------------------------------------------
-- 10. Post-setup: assign roles after creating Auth users
-- ---------------------------------------------------------------------------
-- SELECT public.assign_user_role('founder@wehireright.com', 'founder', 'Jane Founder');
-- SELECT public.assign_user_role('crm@wehireright.com', 'client_relationship_manager', 'Alex CRM');
-- SELECT public.assign_user_role('candrm@wehireright.com', 'candidate_relationship_manager', 'Sam Candidate RM');
-- SELECT public.assign_user_role('recruiter@wehireright.com', 'recruiter', 'Riley Recruiter');
-- SELECT public.assign_user_role('freelancer@wehireright.com', 'freelancer', 'Freya Freelancer');
--
-- Then run: supabase/seed.sql for candidates, job assignments, and notifications.
-- =============================================================================
-- WeHireRight Recruitment CRM – Complete Database Schema
-- =============================================================================
-- Run this entire file in: Supabase Dashboard → SQL Editor → New query → Run
--
-- Includes: extensions, enums, tables, functions, triggers, RLS policies,
--           indexes, realtime, cron helper, and seed data.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 0. Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enable pg_cron from Dashboard → Database → Extensions if you want scheduled reminders

-- ---------------------------------------------------------------------------
-- 1. Custom types
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM (
    'founder',
    'client_relationship_manager',
    'candidate_relationship_manager',
    'recruiter',
    'freelancer'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.candidate_status AS ENUM (
    'applied',
    'screening',
    'interview_scheduled',
    'interview_completed',
    'selected',
    'rejected',
    'joined'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Utility functions
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.assign_user_role(
  p_email TEXT,
  p_role public.user_role,
  p_full_name TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET
    role = p_role,
    full_name = COALESCE(p_full_name, full_name),
    updated_at = NOW()
  WHERE email = p_email;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No profile found for email: %', p_email;
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Tables
-- ---------------------------------------------------------------------------

-- Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  role public.user_role NOT NULL DEFAULT 'recruiter',
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Company branding / settings (single-row config)
CREATE TABLE IF NOT EXISTS public.company_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT NOT NULL DEFAULT 'WeHireRight',
  company_logo_url TEXT,
  branding_color TEXT NOT NULL DEFAULT '#2563eb',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER company_settings_set_updated_at
  BEFORE UPDATE ON public.company_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Clients
CREATE TABLE IF NOT EXISTS public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  open_positions INTEGER NOT NULL DEFAULT 0 CHECK (open_positions >= 0),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER clients_set_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Jobs
CREATE TABLE IF NOT EXISTS public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  company TEXT NOT NULL,
  role TEXT NOT NULL,
  salary TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER jobs_set_updated_at
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Job ↔ Recruiter assignments (many-to-many)
CREATE TABLE IF NOT EXISTS public.job_recruiters (
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  recruiter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (job_id, recruiter_id)
);

-- Candidates
CREATE TABLE IF NOT EXISTS public.candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  mobile TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  position TEXT NOT NULL DEFAULT '',
  experience TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  recruiter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  interview_date DATE,
  status public.candidate_status NOT NULL DEFAULT 'applied',
  remarks TEXT NOT NULL DEFAULT '',
  revenue NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (revenue >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER candidates_set_updated_at
  BEFORE UPDATE ON public.candidates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  read BOOLEAN NOT NULL DEFAULT FALSE,
  related_candidate_id UUID REFERENCES public.candidates(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 4. Auth trigger – auto-create profile on signup
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role public.user_role;
BEGIN
  BEGIN
    v_role := COALESCE(
      (NEW.raw_user_meta_data->>'role')::public.user_role,
      'recruiter'::public.user_role
    );
  EXCEPTION WHEN OTHERS THEN
    v_role := 'recruiter';
  END;

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    v_role
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 5. Business logic triggers
-- ---------------------------------------------------------------------------

-- Notify recruiter when candidate status changes
CREATE OR REPLACE FUNCTION public.notify_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.notifications (user_id, title, message, type, related_candidate_id)
    VALUES (
      NEW.recruiter_id,
      'Candidate Status Updated',
      NEW.name || ' status changed to ' || replace(NEW.status::text, '_', ' '),
      'status_update',
      NEW.id
    );

    -- Also notify founder
    INSERT INTO public.notifications (user_id, title, message, type, related_candidate_id)
    SELECT
      p.id,
      'Candidate Status Updated',
      NEW.name || ' (' || rp.full_name || ') → ' || replace(NEW.status::text, '_', ' '),
      'status_update',
      NEW.id
    FROM public.profiles p
    CROSS JOIN public.profiles rp
    WHERE p.role = 'founder'
      AND rp.id = NEW.recruiter_id
      AND p.id <> NEW.recruiter_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_candidate_status_change ON public.candidates;
CREATE TRIGGER on_candidate_status_change
  AFTER UPDATE ON public.candidates
  FOR EACH ROW EXECUTE FUNCTION public.notify_status_change();

-- Interview reminder batch function (run daily via pg_cron or manually)
CREATE OR REPLACE FUNCTION public.notify_interview_reminder()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER := 0;
BEGIN
  INSERT INTO public.notifications (user_id, title, message, type, related_candidate_id)
  SELECT
    c.recruiter_id,
    'Interview Reminder',
    'Interview scheduled tomorrow for ' || c.name || ' at ' || COALESCE(NULLIF(c.company, ''), 'TBD'),
    'interview_reminder',
    c.id
  FROM public.candidates c
  WHERE c.interview_date = (CURRENT_DATE + INTERVAL '1 day')::date
    AND c.status IN ('interview_scheduled', 'screening')
    AND NOT EXISTS (
      SELECT 1 FROM public.notifications n
      WHERE n.related_candidate_id = c.id
        AND n.type = 'interview_reminder'
        AND n.created_at::date = CURRENT_DATE
    );

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- 6. Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_clients_company ON public.clients(company_name);
CREATE INDEX IF NOT EXISTS idx_jobs_client ON public.jobs(client_id);
CREATE INDEX IF NOT EXISTS idx_jobs_company ON public.jobs(company);
CREATE INDEX IF NOT EXISTS idx_job_recruiters_recruiter ON public.job_recruiters(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_candidates_recruiter ON public.candidates(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_candidates_status ON public.candidates(status);
CREATE INDEX IF NOT EXISTS idx_candidates_interview_date ON public.candidates(interview_date);
CREATE INDEX IF NOT EXISTS idx_candidates_created_at ON public.candidates(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

-- ---------------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_recruiters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Founder can view all profiles" ON public.profiles;
CREATE POLICY "Founder can view all profiles"
  ON public.profiles FOR SELECT
  USING (public.get_user_role() = 'founder');

DROP POLICY IF EXISTS "Managers can view team profiles" ON public.profiles;
CREATE POLICY "Managers can view team profiles"
  ON public.profiles FOR SELECT
  USING (
    public.get_user_role() IN (
      'founder',
      'client_relationship_manager',
      'candidate_relationship_manager'
    )
  );

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Founder can update all profiles" ON public.profiles;
CREATE POLICY "Founder can update all profiles"
  ON public.profiles FOR UPDATE
  USING (public.get_user_role() = 'founder');

-- Company settings
DROP POLICY IF EXISTS "Authenticated users can read settings" ON public.company_settings;
CREATE POLICY "Authenticated users can read settings"
  ON public.company_settings FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Founder can update settings" ON public.company_settings;
CREATE POLICY "Founder can update settings"
  ON public.company_settings FOR UPDATE
  USING (public.get_user_role() = 'founder');

DROP POLICY IF EXISTS "Founder can insert settings" ON public.company_settings;
CREATE POLICY "Founder can insert settings"
  ON public.company_settings FOR INSERT
  WITH CHECK (public.get_user_role() = 'founder');

-- Clients
DROP POLICY IF EXISTS "CRM and founder manage clients" ON public.clients;
CREATE POLICY "CRM and founder manage clients"
  ON public.clients FOR ALL
  USING (public.get_user_role() IN ('founder', 'client_relationship_manager'))
  WITH CHECK (public.get_user_role() IN ('founder', 'client_relationship_manager'));

DROP POLICY IF EXISTS "Others can view clients" ON public.clients;
CREATE POLICY "Others can view clients"
  ON public.clients FOR SELECT
  USING (
    public.get_user_role() IN (
      'founder',
      'client_relationship_manager',
      'candidate_relationship_manager',
      'recruiter',
      'freelancer'
    )
  );

-- Jobs
DROP POLICY IF EXISTS "CRM and founder manage jobs" ON public.jobs;
CREATE POLICY "CRM and founder manage jobs"
  ON public.jobs FOR ALL
  USING (public.get_user_role() IN ('founder', 'client_relationship_manager'))
  WITH CHECK (public.get_user_role() IN ('founder', 'client_relationship_manager'));

DROP POLICY IF EXISTS "Team and assigned recruiters view jobs" ON public.jobs;
CREATE POLICY "Team and assigned recruiters view jobs"
  ON public.jobs FOR SELECT
  USING (
    public.get_user_role() IN (
      'founder',
      'client_relationship_manager',
      'candidate_relationship_manager'
    )
    OR EXISTS (
      SELECT 1 FROM public.job_recruiters jr
      WHERE jr.job_id = jobs.id AND jr.recruiter_id = auth.uid()
    )
  );

-- Job recruiters
DROP POLICY IF EXISTS "CRM and founder manage job assignments" ON public.job_recruiters;
CREATE POLICY "CRM and founder manage job assignments"
  ON public.job_recruiters FOR ALL
  USING (public.get_user_role() IN ('founder', 'client_relationship_manager'))
  WITH CHECK (public.get_user_role() IN ('founder', 'client_relationship_manager'));

DROP POLICY IF EXISTS "Recruiters view own assignments" ON public.job_recruiters;
CREATE POLICY "Recruiters view own assignments"
  ON public.job_recruiters FOR SELECT
  USING (
    recruiter_id = auth.uid()
    OR public.get_user_role() IN (
      'founder',
      'client_relationship_manager',
      'candidate_relationship_manager'
    )
  );

-- Candidates
DROP POLICY IF EXISTS "Leadership view all candidates" ON public.candidates;
CREATE POLICY "Leadership view all candidates"
  ON public.candidates FOR SELECT
  USING (
    public.get_user_role() IN (
      'founder',
      'client_relationship_manager',
      'candidate_relationship_manager'
    )
  );

DROP POLICY IF EXISTS "Recruiters view own candidates" ON public.candidates;
CREATE POLICY "Recruiters view own candidates"
  ON public.candidates FOR SELECT
  USING (
    recruiter_id = auth.uid()
    AND public.get_user_role() IN ('recruiter', 'freelancer')
  );

DROP POLICY IF EXISTS "Authorized roles insert candidates" ON public.candidates;
CREATE POLICY "Authorized roles insert candidates"
  ON public.candidates FOR INSERT
  WITH CHECK (
    (
      recruiter_id = auth.uid()
      AND public.get_user_role() IN ('recruiter', 'freelancer')
    )
    OR public.get_user_role() IN ('founder', 'candidate_relationship_manager')
  );

DROP POLICY IF EXISTS "Authorized roles update candidates" ON public.candidates;
CREATE POLICY "Authorized roles update candidates"
  ON public.candidates FOR UPDATE
  USING (
    (
      recruiter_id = auth.uid()
      AND public.get_user_role() IN ('recruiter', 'freelancer')
    )
    OR public.get_user_role() IN ('founder', 'candidate_relationship_manager')
  );

DROP POLICY IF EXISTS "Founder delete candidates" ON public.candidates;
CREATE POLICY "Founder delete candidates"
  ON public.candidates FOR DELETE
  USING (public.get_user_role() = 'founder');

-- Notifications
DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
CREATE POLICY "Users view own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Direct client inserts blocked; triggers/functions use SECURITY DEFINER
DROP POLICY IF EXISTS "Block direct notification inserts" ON public.notifications;
CREATE POLICY "Block direct notification inserts"
  ON public.notifications FOR INSERT
  WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- 8. Realtime (live notification updates in the app)
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ---------------------------------------------------------------------------
-- 9. Seed data – company settings & clients
-- ---------------------------------------------------------------------------
INSERT INTO public.company_settings (company_name, branding_color)
SELECT 'WeHireRight', '#2563eb'
WHERE NOT EXISTS (SELECT 1 FROM public.company_settings LIMIT 1);

-- Only insert clients if table is empty
INSERT INTO public.clients (company_name, contact_person, email, phone, open_positions)
SELECT * FROM (VALUES
  ('TechCorp Inc',       'Sarah Johnson',  'sarah@techcorp.com',       '+1-555-0101', 5),
  ('Global Finance Ltd', 'Michael Chen',   'mchen@globalfinance.com',  '+1-555-0102', 3),
  ('HealthPlus Medical', 'Emily Davis',    'emily@healthplus.com',     '+1-555-0103', 8),
  ('NovaRetail Group',   'James Wilson',   'jwilson@novaretail.com',   '+1-555-0104', 2),
  ('CloudScale Systems', 'Priya Sharma',   'priya@cloudscale.io',      '+1-555-0105', 6)
) AS v(company_name, contact_person, email, phone, open_positions)
WHERE NOT EXISTS (SELECT 1 FROM public.clients LIMIT 1);

-- Seed jobs linked to clients (by company name lookup)
INSERT INTO public.jobs (client_id, company, role, salary, location, description)
SELECT
  c.id,
  c.company_name,
  j.role,
  j.salary,
  j.location,
  j.description
FROM (VALUES
  ('TechCorp Inc',       'Senior React Developer',   '$120,000 – $150,000', 'Remote',        'Build scalable front-end apps with React and TypeScript.'),
  ('TechCorp Inc',       'DevOps Engineer',          '$110,000 – $140,000', 'New York, NY',  'Manage CI/CD pipelines and AWS infrastructure.'),
  ('Global Finance Ltd', 'Financial Analyst',        '$85,000 – $105,000',  'Chicago, IL',   'Analyze market trends and prepare investment reports.'),
  ('HealthPlus Medical', 'Registered Nurse',         '$70,000 – $90,000',   'Boston, MA',    'Provide patient care in a fast-paced hospital environment.'),
  ('CloudScale Systems', 'Solutions Architect',      '$140,000 – $180,000', 'San Francisco', 'Design cloud-native solutions for enterprise clients.')
) AS j(company_name, role, salary, location, description)
JOIN public.clients c ON c.company_name = j.company_name
WHERE NOT EXISTS (SELECT 1 FROM public.jobs LIMIT 1);

-- ---------------------------------------------------------------------------
-- 10. Post-setup: assign roles after creating Auth users
-- ---------------------------------------------------------------------------
-- SELECT public.assign_user_role('founder@wehireright.com', 'founder', 'Jane Founder');
-- SELECT public.assign_user_role('crm@wehireright.com', 'client_relationship_manager', 'Alex CRM');
-- SELECT public.assign_user_role('candrm@wehireright.com', 'candidate_relationship_manager', 'Sam Candidate RM');
-- SELECT public.assign_user_role('recruiter@wehireright.com', 'recruiter', 'Riley Recruiter');
-- SELECT public.assign_user_role('freelancer@wehireright.com', 'freelancer', 'Freya Freelancer');
--
-- Then run: supabase/seed.sql for candidates, job assignments, and notifications.

