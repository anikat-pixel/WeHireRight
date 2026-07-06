import type { CandidateStatus, UserRole } from '../types'

export const APP_NAME = 'WeHireRight'

export const ROLE_LABELS: Record<UserRole, string> = {
  founder: 'Founder',
  client_relationship_manager: 'Client Relationship Manager',
  candidate_relationship_manager: 'Candidate Relationship Manager',
  team_leader: 'Team Leader',
  recruiter: 'Recruiter',
  freelancer: 'Freelancer',
}

export const STATUS_LABELS: Record<CandidateStatus, string> = {
  applied: 'Applied',
  screening: 'Screening',
  interview_scheduled: 'Interview Scheduled',
  interview_completed: 'Interview Completed',
  selected: 'Selected',
  rejected: 'Rejected',
  joined: 'Joined',
}

export const STATUS_OPTIONS: CandidateStatus[] = [
  'applied',
  'screening',
  'interview_scheduled',
  'interview_completed',
  'selected',
  'rejected',
  'joined',
]

export const STATUS_COLORS: Record<CandidateStatus, string> = {
  applied: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  screening: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  interview_scheduled: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  interview_completed: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
  selected: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  joined: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
}

export const NAV_ITEMS: {
  path: string
  label: string
  icon: string
  roles: UserRole[]
}[] = [
  {
  path: '/dashboard',
  label: 'Dashboard',
  icon: 'LayoutDashboard',
  roles: [
    'founder',
    'client_relationship_manager',
    'candidate_relationship_manager',
    'recruiter',
    'freelancer'
  ],
  },
  {
    path: "/recruiters",
    label: "Recruiters",
    icon: "Users",
    roles: [
      "founder",
      "client_relationship_manager"
  ],
  },
  { path: '/candidates', label: 'Candidates', icon: 'Users', roles: ['founder', 'candidate_relationship_manager', 'recruiter', 'freelancer'] },
  { path: '/clients', label: 'Clients', icon: 'Building2', roles: ['founder', 'client_relationship_manager', 'candidate_relationship_manager'] },
  { path: '/jobs', label: 'Jobs', icon: 'Briefcase', roles: ['founder', 'client_relationship_manager', 'recruiter', 'freelancer'] },
  { path: '/reports', label: 'Reports', icon: 'FileBarChart', roles: ['founder', 'client_relationship_manager', 'candidate_relationship_manager'] },
  { path: '/notifications', label: 'Notifications', icon: 'Bell', roles: ['founder', 'client_relationship_manager', 'candidate_relationship_manager', 'recruiter', 'freelancer'] },
  { path: '/settings', label: 'Settings', icon: 'Settings', roles: ['founder', 'client_relationship_manager', 'candidate_relationship_manager', 'recruiter', 'freelancer'] },
]
