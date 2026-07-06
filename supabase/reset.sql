-- =============================================================================
-- WeHireRight – Reset script (DESTRUCTIVE – dev use only)
-- Drops all public CRM objects. Does NOT delete auth.users.
-- =============================================================================

DROP TRIGGER IF EXISTS on_candidate_status_change ON public.candidates;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

DROP FUNCTION IF EXISTS public.notify_interview_reminder() CASCADE;
DROP FUNCTION IF EXISTS public.notify_status_change() CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.assign_user_role(TEXT, public.user_role, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.get_user_role() CASCADE;
DROP FUNCTION IF EXISTS public.set_updated_at() CASCADE;

DROP TABLE IF EXISTS public.notifications CASCADE;
DROP TABLE IF EXISTS public.candidates CASCADE;
DROP TABLE IF EXISTS public.job_recruiters CASCADE;
DROP TABLE IF EXISTS public.jobs CASCADE;
DROP TABLE IF EXISTS public.clients CASCADE;
DROP TABLE IF EXISTS public.company_settings CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

DROP TYPE IF EXISTS public.candidate_status CASCADE;
DROP TYPE IF EXISTS public.user_role CASCADE;

-- After reset, re-run schema.sql
