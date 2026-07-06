import { Building2, Edit, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { Modal } from '../components/ui/Modal'
import { supabase } from '../lib/supabase'
import type { Client } from '../types'

const emptyClient = {
  company_name: '',
  contact_person: '',
  email: '',
  phone: '',
  open_positions: '0',
}

export function ClientsPage() {
  const { profile } = useAuth()
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyClient)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const canManage = profile?.role === 'founder' || profile?.role === 'client_relationship_manager'

  const fetchClients = async () => {
    const { data } = await supabase.from('clients').select('*').order('company_name')
    if (data) setClients(data as Client[])
    setLoading(false)
  }

  useEffect(() => {
    fetchClients()
  }, [])

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyClient)
    setError('')
    setModalOpen(true)
  }

  const openEdit = (client: Client) => {
    setEditingId(client.id)
    setForm({
      company_name: client.company_name,
      contact_person: client.contact_person,
      email: client.email,
      phone: client.phone,
      open_positions: String(client.open_positions),
    })
    setError('')
    setModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')

    const payload = {
      company_name: form.company_name,
      contact_person: form.contact_person,
      email: form.email,
      phone: form.phone,
      open_positions: parseInt(form.open_positions, 10) || 0,
      updated_at: new Date().toISOString(),
    }

    const { error: saveError } = editingId
      ? await supabase.from('clients').update(payload).eq('id', editingId)
      : await supabase.from('clients').insert({ ...payload, created_by: profile?.id })

    if (saveError) {
      setError(saveError.message)
      setSaving(false)
      return
    }

    setModalOpen(false)
    setSaving(false)
    fetchClients()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this client?')) return
    await supabase.from('clients').delete().eq('id', id)
    fetchClients()
  }

  if (loading) return <LoadingSpinner />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Clients</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage client companies and open positions
          </p>
        </div>
        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Client
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {clients.length === 0 ? (
          <Card className="col-span-full py-12 text-center text-slate-500">
            No clients yet. Add your first client to get started.
          </Card>
        ) : (
          clients.map((client) => (
            <Card key={client.id}>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-brand/10 p-2 text-brand">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                      {client.company_name}
                    </h3>
                    <p className="text-sm text-slate-500">{client.contact_person}</p>
                  </div>
                </div>
                {canManage && (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(client)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    {profile?.role === 'founder' && (
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(client.id)}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    )}
                  </div>
                )}
              </div>
              <div className="mt-4 space-y-1 text-sm text-slate-600 dark:text-slate-400">
                <p>{client.email}</p>
                <p>{client.phone}</p>
                <p className="mt-2 font-medium text-brand">
                  {client.open_positions} open position{client.open_positions !== 1 ? 's' : ''}
                </p>
              </div>
            </Card>
          ))
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Client' : 'Add Client'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Company Name"
            value={form.company_name}
            onChange={(e) => setForm({ ...form, company_name: e.target.value })}
            required
          />
          <Input
            label="Contact Person"
            value={form.contact_person}
            onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
            required
          />
          <Input
            label="Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          <Input
            label="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            required
          />
          <Input
            label="Open Positions"
            type="number"
            min="0"
            value={form.open_positions}
            onChange={(e) => setForm({ ...form, open_positions: e.target.value })}
          />

          {error && (
            <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-900/20">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update' : 'Add Client'}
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
