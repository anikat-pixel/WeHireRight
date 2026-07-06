-- =============================================================================
-- WeHireRight – pg_cron setup for interview reminders
-- Enable "pg_cron" extension in Supabase Dashboard → Database → Extensions first
-- =============================================================================

-- Remove existing job if re-running
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'wehireright-interview-reminders';

-- Schedule daily at 08:00 UTC
SELECT cron.schedule(
  'wehireright-interview-reminders',
  '0 8 * * *',
  $$SELECT public.notify_interview_reminder()$$
);

-- Verify scheduled jobs:
-- SELECT * FROM cron.job;

-- Run immediately for testing:
-- SELECT public.notify_interview_reminder();
