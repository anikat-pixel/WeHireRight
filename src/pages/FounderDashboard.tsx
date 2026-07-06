import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Calendar,
  CheckCircle,
  DollarSign,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react'
import { Card, CardHeader, StatCard } from '../components/ui/Card'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { supabase } from '../lib/supabase'
import type { Candidate, Profile, RecruiterPerformance } from '../types'

export function FounderDashboard() {
  const [loading, setLoading] = useState(true)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [recruiters, setRecruiters] = useState<Profile[]>([])

  useEffect(() => {
    const fetchData = async () => {
      const [candidatesRes, recruitersRes] = await Promise.all([
        supabase.from('candidates').select('*, recruiter:profiles!recruiter_id(full_name)'),
        supabase.from('profiles').select('*').in('role', ['recruiter', 'freelancer']),
      ])

      if (candidatesRes.data) setCandidates(candidatesRes.data as Candidate[])
      if (recruitersRes.data) setRecruiters(recruitersRes.data as Profile[])
      setLoading(false)
    }

    fetchData()
  }, [])

  if (loading) return <LoadingSpinner />

  const totalCandidates = candidates.length
  const interviews = candidates.filter((c) =>
    ['interview_scheduled', 'interview_completed'].includes(c.status)
  ).length
  const selected = candidates.filter((c) => c.status === 'selected').length
  const joined = candidates.filter((c) => c.status === 'joined').length
  const revenue = candidates.reduce((sum, c) => sum + (Number(c.revenue) || 0), 0)

  const recruiterPerformance: RecruiterPerformance[] = recruiters.map((r) => {
    const rc = candidates.filter((c) => c.recruiter_id === r.id)
    return {
      recruiter_id: r.id,
      full_name: r.full_name,
      total: rc.length,
      selected: rc.filter((c) => c.status === 'selected').length,
      joined: rc.filter((c) => c.status === 'joined').length,
      revenue: rc.reduce((sum, c) => sum + (Number(c.revenue) || 0), 0),
    }
  })

  const teamPerformance = [
    { role: 'Recruiters', count: recruiters.filter((r) => r.role === 'recruiter').length },
    {
      role: 'Freelancers',
      count: recruiters.filter((r) => r.role === 'freelancer').length,
    },
  ]

  const chartData = recruiterPerformance
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)
    .map((r) => ({
      name: r.full_name.split(' ')[0],
      candidates: r.total,
      joined: r.joined,
    }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Founder Dashboard</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Overview of recruitment performance and revenue
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
        <StatCard title="Total Candidates" value={totalCandidates} icon={<Users className="h-6 w-6" />} />
        <StatCard title="Interviews" value={interviews} icon={<Calendar className="h-6 w-6" />} />
        <StatCard title="Selected" value={selected} icon={<CheckCircle className="h-6 w-6" />} />
        <StatCard title="Joined" value={joined} icon={<UserCheck className="h-6 w-6" />} />
        <StatCard
          title="Revenue"
          value={`$${revenue.toLocaleString()}`}
          icon={<DollarSign className="h-6 w-6" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Recruiter Performance" subtitle="Top performers by candidate volume" />
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="candidates" fill="#2563eb" name="Candidates" radius={[4, 4, 0, 0]} />
                <Bar dataKey="joined" fill="#10b981" name="Joined" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Team Performance" subtitle="Recruitment team breakdown" />
          <div className="space-y-4">
            {teamPerformance.map((team) => (
              <div
                key={team.role}
                className="flex items-center justify-between rounded-lg bg-slate-50 p-4 dark:bg-slate-800"
              >
                <div className="flex items-center gap-3">
                  <TrendingUp className="h-5 w-5 text-brand" />
                  <span className="font-medium text-slate-900 dark:text-slate-100">{team.role}</span>
                </div>
                <span className="text-2xl font-bold text-brand">{team.count}</span>
              </div>
            ))}

            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left dark:border-slate-700">
                    <th className="pb-2 font-medium text-slate-500">Recruiter</th>
                    <th className="pb-2 font-medium text-slate-500">Total</th>
                    <th className="pb-2 font-medium text-slate-500">Selected</th>
                    <th className="pb-2 font-medium text-slate-500">Joined</th>
                    <th className="pb-2 font-medium text-slate-500">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {recruiterPerformance.map((r) => (
                    <tr key={r.recruiter_id} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-2 text-slate-900 dark:text-slate-100">{r.full_name}</td>
                      <td className="py-2">{r.total}</td>
                      <td className="py-2">{r.selected}</td>
                      <td className="py-2">{r.joined}</td>
                      <td className="py-2">${r.revenue.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
