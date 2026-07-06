import { format } from 'date-fns'
import { Edit, Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { StatusBadge } from '../components/ui/StatusBadge'
import { STATUS_OPTIONS, STATUS_LABELS } from '../lib/constants'
import { supabase } from '../lib/supabase'
import type { Candidate, CandidateStatus } from '../types'

export function CandidatesPage() {
  const { profile } = useAuth()
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<CandidateStatus | 'all'>('all')

  const canManageAll = profile?.role === 'founder' || profile?.role === 'candidate_relationship_manager'
  const canAdd = ['founder', 'candidate_relationship_manager', 'recruiter', 'freelancer'].includes(
    profile?.role ?? ''
  )

  const fetchCandidates = async () => {
    setLoading(true)
    let query = supabase
      .from('candidates')
      .select('*, recruiter:profiles!recruiter_id(id, full_name, email)')
      .order('created_at', { ascending: false })

    const { data, error } = await query

    if (!error && data) {
      setCandidates(data as Candidate[])
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchCandidates()
  }, [profile])

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this candidate?')) return
    await supabase.from('candidates').delete().eq('id', id)
    fetchCandidates()
  }

  const filtered = candidates.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      c.company.toLowerCase().includes(search.toLowerCase())
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter
    return matchesSearch && matchesStatus
  })

  if (loading) return <LoadingSpinner />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Candidates</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {canManageAll ? 'Manage all candidates' : 'View and manage your candidates'}
          </p>
        </div>
        {canAdd && (
          <Link to="/candidates/new">
            <Button>
              <Plus className="h-4 w-4" />
              Add Candidate
            </Button>
          </Link>
        )}
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search by name, email, or company..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as CandidateStatus | 'all')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
          >
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-slate-500">Name</th>
                <th className="px-4 py-3 text-left font-medium text-slate-500">Contact</th>
                <th className="px-4 py-3 text-left font-medium text-slate-500">Company</th>
                <th className="px-4 py-3 text-left font-medium text-slate-500">Position</th>
                {canManageAll && (
                  <th className="px-4 py-3 text-left font-medium text-slate-500">Recruiter</th>
                )}
                <th className="px-4 py-3 text-left font-medium text-slate-500">Interview</th>
                <th className="px-4 py-3 text-left font-medium text-slate-500">Status</th>
                <th className="px-4 py-3 text-right font-medium text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    No candidates found
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="border-b border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {c.name}
                    </td>
                    <td className="px-4 py-3">
                      <div>{c.mobile}</div>
                      <div className="text-xs text-slate-500">{c.email}</div>
                    </td>
                    <td className="px-4 py-3">{c.company}</td>
                    <td className="px-4 py-3">{c.position}</td>
                    {canManageAll && (
                      <td className="px-4 py-3">{c.recruiter?.full_name || '—'}</td>
                    )}
                    <td className="px-4 py-3">
                      {c.interview_date
                        ? format(new Date(c.interview_date), 'MMM d, yyyy')
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link to={`/candidates/${c.id}/edit`}>
                          <Button variant="ghost" size="sm">
                            <Edit className="h-4 w-4" />
                          </Button>
                        </Link>
                        {profile?.role === 'founder' && (
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(c.id)}>
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
