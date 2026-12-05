import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { NeoBrutalistCard } from '@/components/ui/NeoBrutalistCard'
import { NeoBrutalistButton } from '@/components/ui/NeoBrutalistButton'
import { listSettings, createSettings, updateSettings } from '@/services/api'
import { Save, Mail, ShieldCheck } from 'lucide-react'

export default function Settings() {
  const [settings, setSettings] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const loadSettings = async () => {
    try {
      const res = await listSettings()
      setSettings(res.data)
      setLoading(false)
    } catch (err: any) {
      setError(err.message || 'Failed to load settings')
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const payload: any = {
        daily_target: parseInt(dailyTargetRef.current?.value || '50'),
        followup_default_days: parseInt(followupDefaultRef.current?.value || '5'),
        email_integration_enabled: emailIntegrationRef.current?.checked || false,
      }

      if (settings?.id) {
        await updateSettings(settings.id, payload)
      } else {
        await createSettings(payload)
      }
      setSaved(true)
      setSaving(false)
      setTimeout(() => setSaved(false), 2000)
    } catch (err: any) {
      setError(err.message || 'Failed to save settings')
      setSaving(false)
    }
  }

  const dailyTargetRef = useState<HTMLInputElement>(null)[0]
  const followupDefaultRef = useState<HTMLInputElement>(null)[0]
  const emailIntegrationRef = useState<HTMLInputElement>(null)[0]

  const dailyTargetValue = settings?.daily_target ?? 50
  const followupDefaultValue = settings?.followup_default_days ?? 5
  const emailIntegrationValue = settings?.email_integration_enabled ?? false

  return (
    <Layout>
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="font-cabinet font-extrabold text-4xl text-nb-black mb-2">
            Settings / Integrations
          </h1>
          <NeoBrutalistButton variant="black" size="sm" onClick={loadSettings}>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 mr-1">⟳</span>
              Refresh
            </span>
          </NeoBrutalistButton>
        </div>

        {error && (
          <div className="mb-6 p-4 border-2 border-nb-black bg-red-100 text-red-900 font-satoshi text-sm">
            {error}
          </div>
        )}

        <div className="space-y-6">
          <div className="p-4 border-2 border-nb-black bg-nb-white rounded-nb-card">
            <h3 className="font-satoshi font-bold text-nb-black text-sm mb-2">
              Daily Application Target
            </h3>
            <p className="font-satoshi text-nb-black mb-3 text-sm">
              Configurable target for application work. Default: 50. Not a hard cap.
            </p>
            <input
              ref={dailyTargetRef}
              type="number"
              defaultValue={dailyTargetValue}
              min="1"
              className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-satoshi text-sm"
            />
          </div>

          <div className="p-4 border-2 border-nb-black bg-nb-white rounded-nb-card">
            <h3 className="font-satoshi font-bold text-nb-black text-sm mb-2">
              Follow-Up Default
            </h3>
            <p className="font-satoshi text-nb-black mb-3 text-sm">
              Days after confirmed submission before a follow-up draft is prepared.
              Default: 5.
            </p>
            <input
              ref={followupDefaultRef}
              type="number"
              defaultValue={followupDefaultValue}
              min="1"
              className="w-full px-4 py-3 border-2 border-nb-black bg-nb-white focus:border-nb-black/50 outline-none font-satoshi text-sm"
            />
          </div>

          <div className="p-4 border-2 border-nb-black bg-nb-white rounded-nb-card">
            <h3 className="font-satoshi font-bold text-nb-black text-sm mb-2">
              Gmail Integration (OAuth)
            </h3>
            <p className="font-satoshi text-nb-black mb-3 text-sm">
              Optional. Requires explicit OAuth setup and user consent.
              Least-privilege scopes only.
            </p>
            <NeoBrutalistButton variant="black" size="sm" disabled>
              <span className="w-3 h-3 opacity-50">⚙</span>
              Connect Gmail (OAuth pending)
            </NeoBrutalistButton>
          </div>

          <NeoBrutalistButton
            variant="black"
            size="md"
            className="w-full"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Settings'}
          </NeoBrutalistButton>
        </div>

        <NeoBrutalistCard variant="sage" size="standard" className="p-6 mt-8">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-4 h-4 text-nb-green-500" />
            <h3 className="font-cabinet font-bold text-sm text-nb-black">
              Safety Commitments
            </h3>
          </div>
          <ul className="space-y-3 text-nb-black font-satoshi text-sm">
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              No application is submitted without your explicit confirmation.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              No email is sent without your explicit action.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              Match scores rank jobs — they never block applications.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              No CAPTCHA/MFA/access-control bypass.
            </li>
            <li className="flex items-start gap-2">
              <span className="text-nb-black">•</span>
              No fabricated skills, experience, or answers.
            </li>
          </ul>
        </NeoBrutalistCard>
      </div>
    </Layout>
  )
}
