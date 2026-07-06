-- =============================================================================
-- WeHireRight – Seed Data (run AFTER schema.sql and Auth users are created)
-- =============================================================================
-- Prerequisites:
--   1. Run supabase/schema.sql
--   2. Create Auth users in Supabase Dashboard
--   3. Assign roles (uncomment and run the assign_user_role calls in schema.sql)
--   4. Run this file
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Assign demo roles (uncomment after creating Auth users)
-- ---------------------------------------------------------------------------
-- SELECT public.assign_user_role('founder@wehireright.com', 'founder', 'Jane Founder');
-- SELECT public.assign_user_role('crm@wehireright.com', 'client_relationship_manager', 'Alex Morgan');
-- SELECT public.assign_user_role('candrm@wehireright.com', 'candidate_relationship_manager', 'Sam Patel');
-- SELECT public.assign_user_role('recruiter@wehireright.com', 'recruiter', 'Riley Johnson');
-- SELECT public.assign_user_role('freelancer@wehireright.com', 'freelancer', 'Freya Chen');

-- ---------------------------------------------------------------------------
-- 2. Assign recruiters to jobs
-- ---------------------------------------------------------------------------
INSERT INTO public.job_recruiters (job_id, recruiter_id)
SELECT j.id, p.id
FROM public.jobs j
CROSS JOIN public.profiles p
WHERE p.email = 'recruiter@wehireright.com'
  AND j.role IN ('Senior React Developer', 'Financial Analyst', 'Registered Nurse')
ON CONFLICT DO NOTHING;

INSERT INTO public.job_recruiters (job_id, recruiter_id)
SELECT j.id, p.id
FROM public.jobs j
CROSS JOIN public.profiles p
WHERE p.email = 'freelancer@wehireright.com'
  AND j.role IN ('DevOps Engineer', 'Solutions Architect')
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Sample candidates (linked to recruiter@wehireright.com)
-- ---------------------------------------------------------------------------
INSERT INTO public.candidates (
  name, mobile, email, company, position, experience, location,
  recruiter_id, interview_date, status, remarks, revenue
)
SELECT
  c.name, c.mobile, c.email, c.company, c.position, c.experience, c.location,
  p.id, c.interview_date::date, c.status::public.candidate_status, c.remarks, c.revenue
FROM (VALUES
  ('Alice Thompson',   '+1-555-1001', 'alice.t@email.com',   'TechCorp Inc',       'Senior React Developer', '6 years',  'Remote',        (CURRENT_DATE + 2),  'interview_scheduled',  'Strong React portfolio',           0),
  ('Bob Martinez',     '+1-555-1002', 'bob.m@email.com',     'TechCorp Inc',       'DevOps Engineer',        '4 years',  'New York, NY',  (CURRENT_DATE + 5),  'screening',            'AWS certified',                    0),
  ('Carol White',      '+1-555-1003', 'carol.w@email.com',   'Global Finance Ltd', 'Financial Analyst',      '3 years',  'Chicago, IL',   NULL,                'applied',              'CFA Level 1 passed',               0),
  ('David Kim',        '+1-555-1004', 'david.k@email.com',   'HealthPlus Medical', 'Registered Nurse',       '8 years',  'Boston, MA',    (CURRENT_DATE - 3),  'interview_completed',  'Excellent bedside manner',         0),
  ('Eva Rodriguez',    '+1-555-1005', 'eva.r@email.com',     'CloudScale Systems', 'Solutions Architect',    '10 years', 'San Francisco', (CURRENT_DATE + 1),  'interview_scheduled',  'Former AWS SA',                    0),
  ('Frank Liu',        '+1-555-1006', 'frank.l@email.com',   'TechCorp Inc',       'Senior React Developer', '5 years',  'Remote',        (CURRENT_DATE - 10), 'selected',             'Offer extended',                   15000),
  ('Grace Park',       '+1-555-1007', 'grace.p@email.com',   'NovaRetail Group',   'Store Manager',          '7 years',  'Seattle, WA',   (CURRENT_DATE - 30), 'joined',               'Started last month',               12000),
  ('Henry Adams',      '+1-555-1008', 'henry.a@email.com',   'Global Finance Ltd', 'Financial Analyst',      '2 years',  'Chicago, IL',   (CURRENT_DATE - 7),  'rejected',             'Insufficient experience',          0)
) AS c(name, mobile, email, company, position, experience, location, interview_date, status, remarks, revenue)
JOIN public.profiles p ON p.email = 'recruiter@wehireright.com'
WHERE EXISTS (SELECT 1 FROM public.profiles WHERE email = 'recruiter@wehireright.com')
  AND NOT EXISTS (
    SELECT 1 FROM public.candidates WHERE email = 'alice.t@email.com'
  );

-- Freelancer-owned candidates
INSERT INTO public.candidates (
  name, mobile, email, company, position, experience, location,
  recruiter_id, interview_date, status, remarks, revenue
)
SELECT
  c.name, c.mobile, c.email, c.company, c.position, c.experience, c.location,
  p.id, c.interview_date::date, c.status::public.candidate_status, c.remarks, c.revenue
FROM (VALUES
  ('Ivy Chen',         '+1-555-2001', 'ivy.c@email.com',     'CloudScale Systems', 'Solutions Architect', '9 years',  'San Francisco', (CURRENT_DATE + 3), 'screening',           'Strong cloud background', 0),
  ('Jack Sullivan',    '+1-555-2002', 'jack.s@email.com',    'TechCorp Inc',       'DevOps Engineer',     '5 years',  'New York, NY',  (CURRENT_DATE + 1), 'interview_scheduled', 'Kubernetes expert',       0)
) AS c(name, mobile, email, company, position, experience, location, interview_date, status, remarks, revenue)
JOIN public.profiles p ON p.email = 'freelancer@wehireright.com'
WHERE EXISTS (SELECT 1 FROM public.profiles WHERE email = 'freelancer@wehireright.com')
  AND NOT EXISTS (
    SELECT 1 FROM public.candidates WHERE email = 'ivy.c@email.com'
  );

-- ---------------------------------------------------------------------------
-- 4. Sample notifications
-- ---------------------------------------------------------------------------
INSERT INTO public.notifications (user_id, title, message, type, read, related_candidate_id)
SELECT
  p.id,
  n.title,
  n.message,
  n.type,
  n.read,
  c.id
FROM (VALUES
  ('recruiter@wehireright.com', 'Welcome to WeHireRight', 'Your recruitment CRM is ready. Start adding candidates!', 'info', false, NULL),
  ('recruiter@wehireright.com', 'Interview Reminder',     'Interview scheduled tomorrow for Eva Rodriguez at CloudScale Systems', 'interview_reminder', false, 'eva.r@email.com'),
  ('founder@wehireright.com',   'Weekly Summary',         '12 active candidates across 5 open jobs this week.', 'info', false, NULL)
) AS n(recruiter_email, title, message, type, read, candidate_email)
JOIN public.profiles p ON p.email = n.recruiter_email
LEFT JOIN public.candidates c ON c.email = n.candidate_email
WHERE EXISTS (SELECT 1 FROM public.profiles WHERE email = 'founder@wehireright.com')
  AND NOT EXISTS (
    SELECT 1 FROM public.notifications WHERE title = 'Welcome to WeHireRight'
  );

-- ---------------------------------------------------------------------------
-- 5. Schedule daily interview reminders (requires pg_cron extension)
-- ---------------------------------------------------------------------------
-- Enable pg_cron in Dashboard → Database → Extensions, then run:
--
-- SELECT cron.schedule(
--   'wehireright-interview-reminders',
--   '0 8 * * *',
--   $$SELECT public.notify_interview_reminder()$$
-- );
--
-- Test manually:
-- SELECT public.notify_interview_reminder();
