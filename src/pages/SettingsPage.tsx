import { Moon, Sun, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useSettings } from '../contexts/SettingsContext'
import { useTheme } from '../contexts/ThemeContext'
import { Button } from '../components/ui/Button'
import { Card, CardHeader } from '../components/ui/Card'
import { Input } from '../components/ui/Input'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { ROLE_LABELS } from '../lib/constants'

export function SettingsPage() {
  const { profile } = useAuth()
  const { settings, loading, updateSettings } = useSettings()
  const { theme, setTheme } = useTheme()
  const [companyName, setCompanyName] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [brandColor, setBrandColor] = useState('#2563eb')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!settings) return
    setCompanyName(settings.company_name)
    setLogoUrl(settings.company_logo_url || '')
    setBrandColor(settings.branding_color)
    document.documentElement.style.setProperty('--color-brand', settings.branding_color)
  }, [settings])

  const canEditBranding = profile?.role === 'founder'

  const handleSaveBranding = async () => {
    if (!canEditBranding) return
    setSaving(true)
    setMessage('')

    const { error } = await updateSettings({
      company_name: companyName,
      company_logo_url: logoUrl || null,
      branding_color: brandColor,
    })

    document.documentElement.style.setProperty('--color-brand', brandColor)
    setMessage(error ? error : 'Settings saved successfully')
    setSaving(false)
  }

  if (loading) return <LoadingSpinner />

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your profile and company branding
        </p>
      </div>

      <Card>
        <CardHeader title="Profile" subtitle="Your account information" />
        <div className="space-y-3 text-sm">
          <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
            <span className="text-slate-500">Name</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {profile?.full_name}
            </span>
          </div>
          <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
            <span className="text-slate-500">Email</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {profile?.email}
            </span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-slate-500">Role</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {profile && ROLE_LABELS[profile.role]}
            </span>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Appearance" subtitle="Customize how WeHireRight looks" />
        <div className="flex gap-3">
          <button
            onClick={() => setTheme('light')}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg border p-4 transition-colors ${
              theme === 'light'
                ? 'border-brand bg-brand/5 text-brand'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <Sun className="h-5 w-5" />
            Light Mode
          </button>
          <button
            onClick={() => setTheme('dark')}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg border p-4 transition-colors ${
              theme === 'dark'
                ? 'border-brand bg-brand/5 text-brand'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <Moon className="h-5 w-5" />
            Dark Mode
          </button>
        </div>
      </Card>

      {canEditBranding && (
        <Card>
          <CardHeader
            title="Company Branding"
            subtitle="WeHireRight logo and brand settings"
          />
          <div className="space-y-4">
            <Input
              label="Company Name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
            <Input
              label="Company Logo URL"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://example.com/logo.png"
            />
            {logoUrl && (
              <div className="flex items-center gap-4">
                <img
                  src={logoUrl}
                  alt="Logo preview"
                  className="h-16 w-16 rounded-lg border object-cover"
                  onError={(e) => {
                    ;(e.target as HTMLImageElement).style.display = 'none'
                  }}
                />
                <Upload className="h-5 w-5 text-slate-400" />
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Brand Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="h-10 w-14 cursor-pointer rounded border border-slate-300 dark:border-slate-600"
                />
                <Input value={brandColor} onChange={(e) => setBrandColor(e.target.value)} />
              </div>
            </div>

            {message && (
              <div
                className={`rounded-lg px-4 py-3 text-sm ${
                  message.includes('success')
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20'
                    : 'bg-red-50 text-red-600 dark:bg-red-900/20'
                }`}
              >
                {message}
              </div>
            )}

            <Button onClick={handleSaveBranding} disabled={saving}>
              {saving ? 'Saving...' : 'Save Branding'}
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}
