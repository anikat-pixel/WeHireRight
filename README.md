# WeHireRight - Recruitment CRM

A full-featured recruitment CRM built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, and **Supabase**.

## Features

- **Authentication** — Email/password login with role-based access
- **Roles** — Founder, Client Relationship Manager, Candidate Relationship Manager, Recruiter, Freelancer
- **Founder Dashboard** — KPIs, revenue, recruiter & team performance charts
- **Candidates** — Add, edit, filter; recruiters see only their own candidates
- **Clients** — Manage companies, contacts, and open positions
- **Jobs** — Create job postings and assign recruiters
- **Reports** — Daily, weekly, monthly reports with CSV export
- **Notifications** — Interview reminders and status update alerts
- **Settings** — Company branding, logo, dark mode

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com)
2. Copy `.env.example` to `.env` and add your credentials:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

3. Run the database schema in the Supabase SQL Editor:

```
supabase/schema.sql
```

4. (Optional) Run seed data:

```
supabase/seed.sql
```

### 3. Create users

In Supabase Dashboard → Authentication → Users, create users with email/password.

Then set roles in the SQL Editor:

```sql
UPDATE profiles SET role = 'founder', full_name = 'Your Name'
WHERE email = 'you@example.com';
```

Available roles: `founder`, `client_relationship_manager`, `candidate_relationship_manager`, `recruiter`, `freelancer`

### 4. Run the app

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

## Role Permissions

| Feature | Founder | CRM | Candidate RM | Recruiter | Freelancer |
|---------|---------|-----|--------------|-----------|------------|
| Dashboard | ✅ | — | — | — | — |
| All Candidates | ✅ | View | ✅ | Own only | Own only |
| Clients | ✅ | ✅ | View | — | — |
| Jobs | ✅ | ✅ | — | Assigned | Assigned |
| Reports | ✅ | ✅ | ✅ | — | — |
| Settings/Branding | ✅ | Profile | Profile | Profile | Profile |

## Project Structure

```
src/
├── components/     # UI components and layout
├── contexts/       # Auth, theme, settings providers
├── lib/            # Supabase client, constants, CSV export
├── pages/          # Route pages
├── types/          # TypeScript interfaces
└── App.tsx         # Router configuration
supabase/
├── schema.sql      # Database schema + RLS policies
└── seed.sql        # Sample data
```

## Interview Reminders

The schema includes a `notify_interview_reminder()` function. Schedule it daily via [pg_cron](https://supabase.com/docs/guides/database/extensions/pg_cron):

```sql
SELECT cron.schedule('interview-reminders', '0 8 * * *', 'SELECT notify_interview_reminder()');
```

## Build for Production

```bash
npm run build
npm run preview
```

## Tech Stack

- React 19 + TypeScript
- Vite 8
- Tailwind CSS 4
- Supabase (Auth + PostgreSQL + Realtime)
- React Router 7
- Recharts
- Lucide React
