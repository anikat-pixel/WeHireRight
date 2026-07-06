import { Briefcase, Edit, Plus, Trash2, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Modal } from '../components/ui/Modal'
import { Textarea } from '../components/ui/Textarea'
import { supabase } from '../lib/supabase'
import type { Client, Job, Profile } from '../types'

const emptyJob = {
  company: '',
  role: '',
  salary: '',
  location: '',
  description: '',
  client_id: '',
  recruiter_ids: [] as string[],
}

export function JobsPage() {
  const { profile } = useAuth()
  const [jobs, setJobs] = useState<Job[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [recruiters, setRecruiters] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyJob)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const canManage = profile?.role === 'founder' || profile?.role === 'client_relationship_manager'

  const fetchJobs = async () => {
    const { data: jobsData } = await supabase
      .from('jobs')
      .select('*')
      .order('created_at', { ascending: false })

    if (jobsData) {
      const jobsWithRecruiters = await Promise.all(
        (jobsData as Job[]).map(async (job) => {
          const { data: assignments } = await supabase
            .from('job_recruiters')
            .select('recruiter:profiles!recruiter_id(id, full_name, email, role)')
            .eq('job_id', job.id)

          const assignedRecruiters =
            assignments?.flatMap((a) => {
              const recruiter = a.recruiter as Profile | Profile[] | null
              if (!recruiter) return []
              return Array.isArray(recruiter) ? recruiter : [recruiter]
            }) || []

          return {
            ...job,
            assigned_recruiters: assignedRecruiters,
          }
        })
      )
      setJobs(jobsWithRecruiters)
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchJobs()
    supabase.from('clients').select('*').then(({ data }) => {
      if (data) setClients(data as Client[])
    })
    if (canManage) {
      supabase
        .from('profiles')
        .select('*')
        .in('role', ['recruiter', 'freelancer'])
        .then(({ data }) => {
          if (data) setRecruiters(data as Profile[])
        })
    }
  }, [canManage])

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyJob)
    setError('')
    setModalOpen(true)
  }

  const openEdit = async (job: Job) => {
    const { data: assignments } = await supabase
      .from('job_recruiters')
      .select('recruiter_id')
      .eq('job_id', job.id)

    setEditingId(job.id)
    setForm({
      company: job.company,
      role: job.role,
      salary: job.salary,
      location: job.location,
      description: job.description,
      client_id: job.client_id || '',
      recruiter_ids: assignments?.map((a) => a.recruiter_id) || [],
    })
    setError('')
    setModalOpen(true)
  }

  const toggleRecruiter = (id: string) => {
    setForm((prev) => ({
      ...prev,
      recruiter_ids: prev.recruiter_ids.includes(id)
        ? prev.recruiter_ids.filter((r) => r !== id)
        : [...prev.recruiter_ids, id],
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')

    const payload = {
      company: form.company,
      role: form.role,
      salary: form.salary,
      location: form.location,
      description: form.description,
      client_id: form.client_id || null,
      updated_at: new Date().toISOString(),
    }

    let jobId = editingId

    if (editingId) {
      const { error: updateError } = await supabase.from('jobs').update(payload).eq('id', editingId)
      if (updateError) {
        setError(updateError.message)
        setSaving(false)
        return
      }
      await supabase.from('job_recruiters').delete().eq('job_id', editingId)
    } else {
      const { data, error: insertError } = await supabase
        .from('jobs')
        .insert({ ...payload, created_by: profile?.id })
        .select('id')
        .single()

      if (insertError || !data) {
        setError(insertError?.message || 'Failed to create job')
        setSaving(false)
        return
      }
      jobId = data.id
    }

    if (form.recruiter_ids.length > 0 && jobId) {
      await supabase.from('job_recruiters').insert(
        form.recruiter_ids.map((recruiter_id) => ({ job_id: jobId, recruiter_id }))
      )
    }

    setModalOpen(false)
    setSaving(false)
    fetchJobs()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this job?')) return
    await supabase.from('jobs').delete().eq('id', id)
    fetchJobs()
  }

  if (loading) return <LoadingSpinner />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Jobs</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create and assign recruitment jobs
          </p>
        </div>
        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Create Job
          </Button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {jobs.length === 0 ? (
          <Card className="col-span-full py-12 text-center text-slate-500">
            No jobs yet. Create your first job posting.
          </Card>
        ) : (
          jobs.map((job) => (
            <Card key={job.id}>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-brand/10 p-2 text-brand">
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">{job.role}</h3>
                    <p className="text-sm text-slate-500">{job.company}</p>
                  </div>
                </div>
                {canManage && (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(job)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    {profile?.role === 'founder' && (
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(job.id)}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <p>
                  <span className="font-medium">Salary:</span> {job.salary || 'Not specified'}
                </p>
                <p>
                  <span className="font-medium">Location:</span> {job.location || 'Not specified'}
                </p>
                {job.description && (
                  <p className="line-clamp-2">{job.description}</p>
                )}
              </div>

              {job.assigned_recruiters && job.assigned_recruiters.length > 0 && (
                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <Users className="h-4 w-4 text-slate-400" />
                  <div className="flex flex-wrap gap-1">
                    {job.assigned_recruiters.map((r) => (
                      <span
                        key={r.id}
                        className="rounded-full bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800"
                      >
                        {r.full_name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          ))
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Job' : 'Create Job'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Company"
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
              required
            />
            <Input
              label="Role"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              required
            />
            <Input
              label="Salary"
              value={form.salary}
              onChange={(e) => setForm({ ...form, salary: e.target.value })}
              placeholder="e.g. $80,000 - $100,000"
            />
            <Input
              label="Location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Link to Client (optional)
            </label>
            <select
              value={form.client_id}
              onChange={(e) => setForm({ ...form, client_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
            >
              <option value="">No client linked</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.company_name}
                </option>
              ))}
            </select>
          </div>

          <Textarea
            label="Job Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Assign Recruiters
            </label>
            <div className="flex flex-wrap gap-2">
              {recruiters.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleRecruiter(r.id)}
                  className={`rounded-full px-3 py-1 text-sm transition-colors ${
                    form.recruiter_ids.includes(r.id)
                      ? 'bg-brand text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {r.full_name}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-900/20">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Job' : 'Create Job'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
