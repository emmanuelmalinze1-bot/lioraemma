import { useEffect, useState } from 'react'

import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Save,
  Search,
  Shield,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'

import { navigate, routes } from '@redwoodjs/router'

import {
  adminUpdateUser,
  adminUpdateWithdrawal,
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  subscribeAllWithdrawals,
  subscribeSettings,
  subscribeUsers,
  type AppSettings,
  type UserRecord,
  type WithdrawalRecord,
} from 'src/lib/appState'

const inputCls =
  'w-full rounded-lg border border-[#3b2f4a] bg-[#1f1828] px-3 py-2 text-[12px] text-white placeholder-gray-500 outline-none focus:border-[#E8B94A]'

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <div className="rounded-xl border border-[#2f263a] bg-[#16121c] p-3">
    <p className="text-[10px] text-[#8b95a5]">{label}</p>
    <p className="mt-1 text-lg font-bold text-white">{value}</p>
  </div>
)

const AdminPage = () => {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const [users, setUsers] = useState<UserRecord[]>([])
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([])
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [tab, setTab] = useState<'withdrawals' | 'users' | 'settings'>('withdrawals')
  const [userQuery, setUserQuery] = useState('')
  const [withdrawalQuery, setWithdrawalQuery] = useState('')
  const [userFilter, setUserFilter] = useState<'all' | 'activated' | 'not_activated' | 'blocked'>('all')

  useEffect(() => subscribeSettings(setSettings), [])
  useEffect(() => subscribeUsers(setUsers), [])
  useEffect(() => subscribeAllWithdrawals(setWithdrawals), [])

  const showMsg = (m: string) => {
    setMsg(m)
    setTimeout(() => setMsg(''), 2500)
  }

  const setCountry = (name: string, field: string, value: any) => {
    setSettings((prev) => ({
      ...prev,
      countryAccounts: {
        ...prev.countryAccounts,
        [name]: { ...prev.countryAccounts[name], [field]: value },
      },
    }))
  }

  const setAmount = (name: string, tier: 'shareholder' | 'entry', value: number) => {
    setSettings((prev) => ({
      ...prev,
      countryAccounts: {
        ...prev.countryAccounts,
        [name]: {
          ...prev.countryAccounts[name],
          amounts: { ...prev.countryAccounts[name].amounts, [tier]: value },
        },
      },
    }))
  }

  const onSaveSettings = async () => {
    setSaving(true)
    try {
      await saveSettings(settings)
      showMsg('Saved ✅')
    } catch (e: any) {
      showMsg(e?.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const toggleBlock = async (u: UserRecord) => {
    await adminUpdateUser(u.uid, { blocked: !u.blocked })
    showMsg(u.blocked ? 'User unblocked' : 'User blocked')
  }
  const toggleActivate = async (u: UserRecord) => {
    await adminUpdateUser(u.uid, { activated: !u.activated })
    showMsg(u.activated ? 'User deactivated' : 'User activated')
  }
  const editBalance = async (u: UserRecord) => {
    const v = window.prompt(`Set balance for ${u.email}`, String(u.balance))
    if (v == null) return
    const n = Number(v.replace(/,/g, ''))
    if (!Number.isFinite(n)) return
    await adminUpdateUser(u.uid, { balance: n })
    showMsg('Balance updated')
  }

  const markWithdrawal = async (id: string, status: 'paid' | 'rejected') => {
    await adminUpdateWithdrawal(id, status)
    showMsg(status === 'paid' ? 'Withdrawal marked as paid' : 'Withdrawal cancelled')
  }

  const countries = Object.keys(settings.countryAccounts || DEFAULT_SETTINGS.countryAccounts)
  const pending = withdrawals.filter((w) => w.status === 'pending')
  const paid = withdrawals.filter((w) => w.status === 'paid')

  const uq = userQuery.trim().toLowerCase()
  const filteredUsers = users.filter((u) => {
    if (userFilter === 'activated' && !u.activated) return false
    if (userFilter === 'not_activated' && u.activated) return false
    if (userFilter === 'blocked' && !u.blocked) return false
    if (!uq) return true
    return (
      (u.email || '').toLowerCase().includes(uq) ||
      (u.username || '').toLowerCase().includes(uq) ||
      (u.fullName || '').toLowerCase().includes(uq)
    )
  })
  const activatedCount = users.filter((u) => u.activated).length
  const notActivatedCount = users.filter((u) => !u.activated).length
  const blockedCount = users.filter((u) => u.blocked).length

  const wq = withdrawalQuery.trim().toLowerCase()
  const filteredWithdrawals = withdrawals.filter((w) => {
    if (!wq) return true
    return (
      (w.email || '').toLowerCase().includes(wq) ||
      (w.username || '').toLowerCase().includes(wq) ||
      (w.accountName || '').toLowerCase().includes(wq) ||
      (w.accountNumber || '').toLowerCase().includes(wq) ||
      (w.bank || '').toLowerCase().includes(wq)
    )
  })

  return (
    <div className="min-h-screen bg-[#050608] text-white">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(routes.home())}
              className="flex items-center gap-1.5 rounded-lg border border-[#2f263a] bg-[#16121c] px-3 py-2 text-[12px] text-gray-300 hover:text-[#E8B94A]"
            >
              <ArrowLeft className="h-4 w-4" /> Back to app
            </button>
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold">
                <Shield className="h-5 w-5 text-[#E8B94A]" /> Admin Dashboard
              </h1>
              <p className="text-[11px] text-[#8b95a5]">Manage users, withdrawals, account numbers, and wallpaper.</p>
            </div>
          </div>
          {msg && <span className="rounded-lg bg-[#10b981]/10 px-3 py-2 text-[12px] text-[#10b981]">{msg}</span>}
        </div>

        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Total users" value={users.length} />
          <Stat label="Activated users" value={activatedCount} />
          <Stat label="Not activated" value={notActivatedCount} />
          <Stat label="Pending withdrawals" value={pending.length} />
          <Stat label="Blocked users" value={blockedCount} />
        </div>

        <div className="mb-5 flex flex-wrap gap-2">
          {[
            { id: 'withdrawals', label: 'Withdrawals', icon: Wallet },
            { id: 'users', label: 'Users', icon: Users },
            { id: 'settings', label: 'Settings', icon: Save },
          ].map((t) => {
            const Icon = t.icon
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[12px] font-bold ${active ? 'bg-[#E8B94A] text-black' : 'border border-[#2f263a] bg-[#16121c] text-gray-300 hover:text-white'}`}
              >
                <Icon className="h-4 w-4" /> {t.label}
              </button>
            )
          })}
        </div>

        {tab === 'withdrawals' && (
          <section className="rounded-2xl border border-[#1f2433] bg-[#111420] p-4">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-bold"><Wallet className="h-4 w-4 text-[#E8B94A]" /> Withdrawal Requests</h2>
                <p className="text-[11px] text-[#8b95a5]">Approve or cancel. User will see status on their receipt.</p>
              </div>
              <div className="relative w-full sm:w-[320px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                <input
                  className={inputCls + ' pl-9'}
                  placeholder="Search email, name, bank, account..."
                  value={withdrawalQuery}
                  onChange={(e) => setWithdrawalQuery(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-3">
              {filteredWithdrawals.map((w) => (
                <div key={w.id} className="rounded-xl border border-[#2f263a] bg-[#16121c] p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13px] font-bold text-white">{w.username || 'User'}</p>
                        <span className="text-[11px] text-[#8b95a5]">{w.email}</span>
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${w.status === 'paid' ? 'bg-[#10b981]/15 text-[#10b981]' : w.status === 'rejected' ? 'bg-red-500/15 text-red-400' : 'bg-[#E8B94A]/15 text-[#E8B94A]'}`}>
                          {w.status === 'pending' ? <Clock3 className="h-3 w-3" /> : w.status === 'paid' ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                          {w.status === 'pending' ? 'Pending' : w.status === 'paid' ? 'Paid' : 'Cancelled'}
                        </span>
                      </div>
                      <p className="text-[12px] text-gray-300"><span className="text-[#8b95a5]">Bank:</span> {w.bank}</p>
                      <p className="text-[12px] text-gray-300"><span className="text-[#8b95a5]">Account No:</span> {w.accountNumber}</p>
                      <p className="text-[12px] text-gray-300"><span className="text-[#8b95a5]">Account Name:</span> {w.accountName}</p>
                      <p className="text-[11px] text-[#8b95a5]"><span className="text-[#8b95a5]">Date:</span> {new Date(w.createdAt).toLocaleString()} · <span className="text-[#8b95a5]">Ref:</span> {w.id.slice(0, 12).toUpperCase()}</p>
                    </div>
                    <div className="flex flex-col items-start gap-2 md:items-end">
                      <p className="text-[22px] font-bold text-[#10b981]">₦{Number(w.amount).toLocaleString()}</p>
                      {w.status === 'pending' ? (
                        <div className="flex gap-2">
                          <button type="button" onClick={() => markWithdrawal(w.id, 'paid')} className="rounded-lg bg-[#10b981] px-3 py-2 text-[11px] font-bold text-black">Approve / Mark Paid</button>
                          <button type="button" onClick={() => markWithdrawal(w.id, 'rejected')} className="rounded-lg bg-red-500/15 px-3 py-2 text-[11px] font-bold text-red-400">Cancel</button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#8b95a5]">Action completed</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {filteredWithdrawals.length === 0 && <p className="py-8 text-center text-[12px] text-[#8b95a5]">{withdrawals.length === 0 ? 'No withdrawal requests yet.' : 'No result found.'}</p>}
            </div>
          </section>
        )}

        {tab === 'users' && (
          <section className="rounded-2xl border border-[#1f2433] bg-[#111420] p-4">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-bold"><Users className="h-4 w-4 text-[#E8B94A]" /> Users</h2>
                <p className="text-[11px] text-[#8b95a5]">Search by email, username, or name to block / activate / set balance.</p>
              </div>
              <div className="relative w-full sm:w-[320px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                <input
                  className={inputCls + ' pl-9'}
                  placeholder="Search user by email or name..."
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
              {[
                { id: 'all', label: `All (${users.length})` },
                { id: 'activated', label: `Activated (${activatedCount})` },
                { id: 'not_activated', label: `Not Activated (${notActivatedCount})` },
                { id: 'blocked', label: `Blocked (${blockedCount})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUserFilter(f.id as any)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${userFilter === f.id ? 'bg-[#E8B94A] text-black' : 'border border-[#2f263a] bg-[#16121c] text-gray-300 hover:text-white'}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="space-y-3">
              {filteredUsers.map((u) => (
                <div key={u.uid} className="flex flex-col gap-3 rounded-xl border border-[#2f263a] bg-[#16121c] p-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-[13px] font-bold text-white">{u.username || 'User'} <span className="font-normal text-[#8b95a5]">({u.email})</span></p>
                    <p className="mt-1 text-[11px] text-[#8b95a5]">Balance: <span className="font-semibold text-[#10b981]">₦{Number(u.balance || 0).toLocaleString()}</span></p>
                    <div className="mt-2 flex flex-wrap gap-2 text-[10px]">
                      <span className={`rounded-full px-2 py-0.5 font-bold ${u.blocked ? 'bg-red-500/15 text-red-400' : 'bg-[#10b981]/15 text-[#10b981]'}`}>{u.blocked ? 'Blocked' : 'Active'}</span>
                      <span className={`rounded-full px-2 py-0.5 font-bold ${u.activated ? 'bg-[#10b981]/15 text-[#10b981]' : 'bg-[#E8B94A]/15 text-[#E8B94A]'}`}>{u.activated ? 'Activated' : 'Not activated'}</span>
                      <span className="rounded-full bg-white/5 px-2 py-0.5 font-bold text-gray-300">{u.role || 'user'}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => editBalance(u)} className="rounded-lg border border-[#3b2f4a] px-3 py-2 text-[11px] font-semibold hover:bg-[#1f1828]">Set balance</button>
                    <button type="button" onClick={() => toggleActivate(u)} className="rounded-lg border border-[#3b2f4a] px-3 py-2 text-[11px] font-semibold hover:bg-[#1f1828]">{u.activated ? 'Deactivate' : 'Activate'}</button>
                    <button type="button" onClick={() => toggleBlock(u)} className={`rounded-lg px-3 py-2 text-[11px] font-semibold ${u.blocked ? 'bg-[#10b981]/15 text-[#10b981]' : 'bg-red-500/15 text-red-400'}`}>{u.blocked ? 'Unblock user' : 'Block user'}</button>
                  </div>
                </div>
              ))}
              {filteredUsers.length === 0 && <p className="py-8 text-center text-[12px] text-[#8b95a5]">{users.length === 0 ? 'No users yet.' : 'No user found for this search.'}</p>}
            </div>
            <p className="mt-4 text-[11px] text-[#8b95a5]">Tip: when you block a user, they will be signed out and cannot login until you unblock.</p>
          </section>
        )}

        {tab === 'settings' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#1f2433] bg-[#111420] p-4">
              <h2 className="mb-2 text-[15px] font-bold">Wallpaper (image link)</h2>
              <p className="mb-3 text-[11px] text-[#8b95a5]">Paste an image link. It will show as background for users.</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  className={inputCls}
                  placeholder="https://... image url"
                  value={settings.wallpaperUrl || ''}
                  onChange={(e) => setSettings((p) => ({ ...p, wallpaperUrl: e.target.value }))}
                />
                <button
                  type="button"
                  onClick={onSaveSettings}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E8B94A] px-4 py-2 text-[12px] font-bold text-black disabled:opacity-60"
                >
                  <Save className="h-4 w-4" /> Save
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-[#1f2433] bg-[#111420] p-4">
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-[15px] font-bold">Payment account numbers (by country)</h2>
                  <p className="text-[11px] text-[#8b95a5]">Change bank details users see when activating.</p>
                </div>
                <button
                  type="button"
                  onClick={onSaveSettings}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E8B94A] px-4 py-2 text-[12px] font-bold text-black disabled:opacity-60"
                >
                  <Save className="h-4 w-4" /> Save all changes
                </button>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {countries.map((name) => {
                  const c = settings.countryAccounts[name]
                  return (
                    <div key={name} className="rounded-xl border border-[#2f263a] bg-[#16121c] p-4">
                      <p className="mb-3 text-[13px] font-bold text-[#E8B94A]">{name}</p>
                      <div className="space-y-2">
                        <label className="block text-[10px] text-[#8b95a5]">Bank name
                          <input className={inputCls + ' mt-1'} placeholder="Bank name" value={c.bankName || ''} onChange={(e) => setCountry(name, 'bankName', e.target.value)} />
                        </label>
                        <label className="block text-[10px] text-[#8b95a5]">Account number
                          <input className={inputCls + ' mt-1'} placeholder="Account number" value={c.accountNumber || ''} onChange={(e) => setCountry(name, 'accountNumber', e.target.value)} />
                        </label>
                        <label className="block text-[10px] text-[#8b95a5]">Account name
                          <input className={inputCls + ' mt-1'} placeholder="Account name" value={c.accountName || ''} onChange={(e) => setCountry(name, 'accountName', e.target.value)} />
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[10px] text-[#8b95a5]">Shareholder amount
                            <input className={inputCls + ' mt-1'} type="number" value={c.amounts?.shareholder ?? 0} onChange={(e) => setAmount(name, 'shareholder', Number(e.target.value))} />
                          </label>
                          <label className="text-[10px] text-[#8b95a5]">Entry amount
                            <input className={inputCls + ' mt-1'} type="number" value={c.amounts?.entry ?? 0} onChange={(e) => setAmount(name, 'entry', Number(e.target.value))} />
                          </label>
                        </div>
                        <label className="block text-[10px] text-[#8b95a5]">Telegram message (if no bank details)
                          <input className={inputCls + ' mt-1'} placeholder="Message" value={c.telegramPrefill || ''} onChange={(e) => setCountry(name, 'telegramPrefill', e.target.value)} />
                        </label>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

export default AdminPage
