import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Select } from '../components/ui/Select'
import { Textarea } from '../components/ui/Textarea'
import { STATUS_LABELS, STATUS_OPTIONS } from '../lib/constants'
import { supabase } from '../lib/supabase'
import type { Profile } from '../types'

const emptyForm = {
  name: '',
  mobile: '',
  email: '',
  company: '',
  position: '',
  experience: '',
  location: '',
  recruiter_id: '',
  interview_date: '',
  status: 'applied' as const,
  remarks: '',
  revenue: '0',
}

export function CandidateFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState(emptyForm)
  const [recruiters, setRecruiters] = useState<Profile[]>([])
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const canAssignRecruiter =
    profile?.role === 'founder' || profile?.role === 'candidate_relationship_manager'

  useEffect(() => {
    const loadRecruiters = async () => {
      if (canAssignRecruiter) {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .in('role', ['recruiter', 'freelancer'])
        if (data) setRecruiters(data as Profile[])
      }
    }

    loadRecruiters()

    if (isEdit && id) {
      supabase
        .from('candidates')
        .select('*')
        .eq('id', id)
        .single()
        .then(({ data, error: fetchError }) => {
          if (fetchError || !data) {
            navigate('/candidates')
            return
          }
          setForm({
            name: data.name,
            mobile: data.mobile,
            email: data.email,
            company: data.company,
            position: data.position,
            experience: data.experience,
            location: data.location,
            recruiter_id: data.recruiter_id,
            interview_date: data.interview_date || '',
            status: data.status,
            remarks: data.remarks,
            revenue: String(data.revenue || 0),
          })
          setLoading(false)
        })
    } else if (profile) {
      setForm((prev) => ({ ...prev, recruiter_id: profile.id }))
    }
  }, [id, isEdit, profile, canAssignRecruiter, navigate])

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)

    const payload = {
      name: form.name,
      mobile: form.mobile,
      email: form.email,
      company: form.company,
      position: form.position,
      experience: form.experience,
      location: form.location,
      recruiter_id: canAssignRecruiter ? form.recruiter_id : profile!.id,
      interview_date: form.interview_date || null,
      status: form.status,
      remarks: form.remarks,
      revenue: parseFloat(form.revenue) || 0,
      updated_at: new Date().toISOString(),
    }

    const { error: saveError } = isEdit
      ? await supabase.from('candidates').update(payload).eq('id', id!)
      : await supabase.from('candidates').insert(payload)

    if (saveError) {
      setError(saveError.message)
      setSaving(false)
      return
    }

    navigate('/candidates')
  }

  if (loading) return <LoadingSpinner />

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/candidates">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {isEdit ? 'Edit Candidate' : 'Add Candidate'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEdit ? 'Update candidate information' : 'Add a new candidate to the pipeline'}
          </p>
        </div>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Candidate Name"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              required
            />
            <Input
              label="Mobile Number"
              value={form.mobile}
              onChange={(e) => updateField('mobile', e.target.value)}
            />
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
            />
            <Input
              label="Company"
              value={form.company}
              onChange={(e) => updateField('company', e.target.value)}
            />
            <Input
              label="Position"
              value={form.position}
              onChange={(e) => updateField('position', e.target.value)}
            />
            <Input
              label="Experience"
              value={form.experience}
              onChange={(e) => updateField('experience', e.target.value)}
              placeholder="e.g. 5 years"
            />
            <Input
              label="Location"
              value={form.location}
              onChange={(e) => updateField('location', e.target.value)}
            />
            <Input
              label="Interview Date"
              type="date"
              value={form.interview_date}
              onChange={(e) => updateField('interview_date', e.target.value)}
            />
            <Select
              label="Status"
              value={form.status}
              onChange={(e) => updateField('status', e.target.value)}
              options={STATUS_OPTIONS.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
            />
            {canAssignRecruiter && (
              <Select
                label="Recruiter"
                value={form.recruiter_id}
                onChange={(e) => updateField('recruiter_id', e.target.value)}
                options={[
                  { value: '', label: 'Select recruiter' },
                  ...recruiters.map((r) => ({ value: r.id, label: r.full_name })),
                ]}
                required
              />
            )}
            {profile?.role === 'founder' && (
              <Input
                label="Revenue ($)"
                type="number"
                min="0"
                step="0.01"
                value={form.revenue}
                onChange={(e) => updateField('revenue', e.target.value)}
              />
            )}
          </div>

          <Textarea
            label="Remarks"
            value={form.remarks}
            onChange={(e) => updateField('remarks', e.target.value)}
            placeholder="Notes about the candidate..."
          />

          {error && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Update Candidate' : 'Add Candidate'}
            </Button>
            <Link to="/candidates">
              <Button type="button" variant="secondary">
                Cancel
              </Button>
            </Link>
          </div>
        </form>
      </Card>
    </div>
  )
}
