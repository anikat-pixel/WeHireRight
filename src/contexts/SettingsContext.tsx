import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import type { CompanySettings } from '../types'

interface SettingsContextType {
  settings: CompanySettings | null
  loading: boolean
  updateSettings: (updates: Partial<CompanySettings>) => Promise<{ error: string | null }>
  refreshSettings: () => Promise<void>
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined)

const defaultSettings: CompanySettings = {
  id: '',
  company_name: 'WeHireRight',
  company_logo_url: null,
  branding_color: '#2563eb',
  updated_at: new Date().toISOString(),
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<CompanySettings | null>(defaultSettings)
  const [loading, setLoading] = useState(true)

  const refreshSettings = async () => {
    const { data, error } = await supabase
      .from('company_settings')
      .select('*')
      .limit(1)
      .single()

    if (!error && data) {
      setSettings(data as CompanySettings)
    }
    setLoading(false)
  }

  useEffect(() => {
    refreshSettings()
  }, [])

  const updateSettings = async (updates: Partial<CompanySettings>) => {
    if (!settings?.id) return { error: 'Settings not loaded' }

    const { error } = await supabase
      .from('company_settings')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', settings.id)

    if (!error) {
      setSettings((prev) => (prev ? { ...prev, ...updates } : prev))
    }

    return { error: error?.message ?? null }
  }

  return (
    <SettingsContext.Provider value={{ settings, loading, updateSettings, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  )
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) {
    throw new Error('useSettings must be used within SettingsProvider')
  }
  return context
}
