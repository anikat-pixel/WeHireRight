export type UserRole =
  | 'founder'
  | 'client_relationship_manager'
  | 'candidate_relationship_manager'
  | 'recruiter'
  | 'freelancer'

export type CandidateStatus =
  | 'applied'
  | 'screening'
  | 'interview_scheduled'
  | 'interview_completed'
  | 'selected'
  | 'rejected'
  | 'joined'

export interface Profile {
  id: string
  email: string
  full_name: string
  role: UserRole
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface Candidate {
  id: string
  name: string
  mobile: string
  email: string
  company: string
  position: string
  experience: string
  location: string
  recruiter_id: string
  interview_date: string | null
  status: CandidateStatus
  remarks: string
  revenue: number
  created_at: string
  updated_at: string
  recruiter?: Profile
}

export interface Client {
  id: string
  company_name: string
  contact_person: string
  email: string
  phone: string
  open_positions: number
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface Job {
  id: string
  client_id: string | null
  company: string
  role: string
  salary: string
  location: string
  description: string
  created_by: string | null
  created_at: string
  updated_at: string
  assigned_recruiters?: Profile[]
}

export interface Notification {
  id: string
  user_id: string
  title: string
  message: string
  type: string
  read: boolean
  related_candidate_id: string | null
  created_at: string
}

export interface CompanySettings {
  id: string
  company_name: string
  company_logo_url: string | null
  branding_color: string
  updated_at: string
}

export interface DashboardStats {
  totalCandidates: number
  interviews: number
  selected: number
  joined: number
  revenue: number
}

export interface RecruiterPerformance {
  recruiter_id: string
  full_name: string
  total: number
  selected: number
  joined: number
  revenue: number
}
