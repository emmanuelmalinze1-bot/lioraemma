import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from 'firebase/auth'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  addDoc,
  query,
  where,
  orderBy,
} from 'firebase/firestore'

import { auth, db } from './firebase'

export type AppUser = {
  uid: string
  fullName: string
  username: string
  email: string
  role?: 'admin' | 'user'
  blocked?: boolean
}

export type AppState = {
  user: AppUser | null
  activated: boolean
  balance: number
  todayEarnings: number
  completedTasks: string[]
  adsClaimed: Record<string, boolean>
  adsTodayEarned: number
  dividendClaimedAt: number | null
  lastTaskResetAt: number | null
  wallpaperUrl?: string
}

export type CountryAccount = {
  label: string
  currency: string
  bankName?: string
  accountNumber?: string
  accountName?: string
  telegramPrefill?: string
  amounts: { shareholder: number; entry: number }
}

export type AppSettings = {
  countryAccounts: Record<string, CountryAccount>
  wallpaperUrl: string
}

export type WithdrawalRecord = {
  id: string
  uid: string
  email: string
  username: string
  amount: number
  bank: string
  accountNumber: string
  accountName: string
  status: 'pending' | 'paid' | 'rejected'
  createdAt: number
  platform?: string
}

export type UserRecord = AppUser & {
  activated: boolean
  balance: number
  createdAt?: number
}

export const ADMIN_EMAIL = 'emmanuelmalinze98@gmail.com'

export const DEFAULT_COUNTRY_ACCOUNTS: Record<string, CountryAccount> = {
  Cameroon: {
    label: 'Cameroon Bank',
    currency: 'XAF',
    bankName: 'MTN MOMO',
    accountNumber: '680545817',
    accountName: 'CHANCELINE NWANA',
    amounts: { shareholder: 14000, entry: 9000 },
  },
  GHANA: {
    label: 'Ghana Bank',
    currency: 'GHC',
    bankName: 'TELECEL',
    accountNumber: '0504978574',
    accountName: 'Emmanuel nartey Taye',
    amounts: { shareholder: 230, entry: 170 },
  },
  Nigeria: {
    label: 'Nigeria Bank',
    currency: 'NGN',
    bankName: 'VFD MFB',
    accountNumber: '1049850631',
    accountName: 'EMMANUEL CHISOM MALINZE',
    amounts: { shareholder: 15000, entry: 10000 },
  },
  'South Africa': {
    label: 'South Africa',
    currency: 'ZAR',
    telegramPrefill: "I'm from South Africa and I want to make my payment",
    amounts: { shareholder: 250, entry: 200 },
  },
}

export const DEFAULT_SETTINGS: AppSettings = {
  countryAccounts: DEFAULT_COUNTRY_ACCOUNTS,
  wallpaperUrl: '',
}

export const DEFAULT_APP_STATE: AppState = {
  user: null,
  activated: false,
  balance: 20000,
  todayEarnings: 0,
  completedTasks: [],
  adsClaimed: {},
  adsTodayEarned: 0,
  dividendClaimedAt: null,
  lastTaskResetAt: null,
  wallpaperUrl: '',
}

export const AUTH_CHANGE_EVENT = 'liora:auth-change'
export const SETTINGS_CHANGE_EVENT = 'liora:settings-change'

let cachedState: AppState = { ...DEFAULT_APP_STATE }
let cachedSettings: AppSettings = { ...DEFAULT_SETTINGS }
let userUnsub: (() => void) | null = null
let settingsUnsub: (() => void) | null = null
let authReady = false
let authReadyResolve: (() => void) | null = null
const authReadyPromise = new Promise<void>((resolve) => {
  authReadyResolve = resolve
})

const notifyAuth = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT))
  }
}
const notifySettings = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SETTINGS_CHANGE_EVENT))
  }
}

const normalizeEmail = (email: string) => email.trim().toLowerCase()
export const isAdminEmail = (email?: string | null) =>
  normalizeEmail(email || '') === normalizeEmail(ADMIN_EMAIL)

const userDoc = (uid: string) => doc(db, 'users', uid)
const settingsDoc = () => doc(db, 'settings', 'app')

const mapUserData = (uid: string, data: any): AppState => {
  const user: AppUser = {
    uid,
    fullName: data.fullName || '',
    username: data.username || '',
    email: data.email || '',
    role: data.role || (isAdminEmail(data.email) ? 'admin' : 'user'),
    blocked: !!data.blocked,
  }
  const base: AppState = {
    user,
    activated: !!data.activated,
    balance: typeof data.balance === 'number' ? data.balance : 20000,
    todayEarnings: typeof data.todayEarnings === 'number' ? data.todayEarnings : 0,
    completedTasks: Array.isArray(data.completedTasks) ? data.completedTasks : [],
    adsClaimed:
      data.adsClaimed && typeof data.adsClaimed === 'object' ? data.adsClaimed : {},
    adsTodayEarned:
      typeof data.adsTodayEarned === 'number' ? data.adsTodayEarned : 0,
    dividendClaimedAt:
      typeof data.dividendClaimedAt === 'number' ? data.dividendClaimedAt : null,
    lastTaskResetAt:
      typeof data.lastTaskResetAt === 'number' ? data.lastTaskResetAt : null,
    wallpaperUrl: cachedSettings.wallpaperUrl || '',
  }
  return applyTaskReset(base)
}

const ensureSettingsListener = () => {
  if (settingsUnsub || typeof window === 'undefined') return
  settingsUnsub = onSnapshot(
    settingsDoc(),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data() as any
        cachedSettings = {
          countryAccounts:
            d.countryAccounts && typeof d.countryAccounts === 'object'
              ? d.countryAccounts
              : DEFAULT_COUNTRY_ACCOUNTS,
          wallpaperUrl: typeof d.wallpaperUrl === 'string' ? d.wallpaperUrl : '',
        }
      } else {
        cachedSettings = { ...DEFAULT_SETTINGS }
      }
      cachedState = { ...cachedState, wallpaperUrl: cachedSettings.wallpaperUrl }
      notifySettings()
      notifyAuth()
    },
    () => {
      // ignore listener errors (rules/offline); keep defaults
    }
  )
}

export const initAuthListener = () => {
  if (typeof window === 'undefined') return
  ensureSettingsListener()
  if ((window as any).__lioraAuthInit) return
  ;(window as any).__lioraAuthInit = true

  onAuthStateChanged(auth, async (fbUser) => {
    if (userUnsub) {
      userUnsub()
      userUnsub = null
    }
    if (!fbUser) {
      cachedState = { ...DEFAULT_APP_STATE, wallpaperUrl: cachedSettings.wallpaperUrl }
      authReady = true
      authReadyResolve?.()
      notifyAuth()
      return
    }

    userUnsub = onSnapshot(
      userDoc(fbUser.uid),
      async (snap) => {
        if (!snap.exists()) {
          // create base doc if missing (e.g. admin created in console)
          const base = {
            fullName: fbUser.displayName || (isAdminEmail(fbUser.email) ? 'Admin' : 'Member'),
            username: (fbUser.email || 'user').split('@')[0],
            email: normalizeEmail(fbUser.email || ''),
            role: isAdminEmail(fbUser.email) ? 'admin' : 'user',
            blocked: false,
            activated: isAdminEmail(fbUser.email),
            balance: 20000,
            todayEarnings: 0,
            completedTasks: [],
            adsClaimed: {},
            adsTodayEarned: 0,
            dividendClaimedAt: null,
            createdAt: serverTimestamp(),
          }
          await setDoc(userDoc(fbUser.uid), base)
          return
        }
        const data = snap.data() as any
        if (data.blocked) {
          await fbSignOut(auth)
          cachedState = { ...DEFAULT_APP_STATE, wallpaperUrl: cachedSettings.wallpaperUrl }
          authReady = true
          authReadyResolve?.()
          notifyAuth()
          return
        }
        cachedState = {
          ...mapUserData(fbUser.uid, data),
          wallpaperUrl: cachedSettings.wallpaperUrl,
        }
        authReady = true
        authReadyResolve?.()
        notifyAuth()
      },
      () => {
        // permission/offline
      }
    )
  })
}

export const waitForAuthReady = async () => {
  if (authReady) return
  await authReadyPromise
}

export const subscribeAppState = (cb: (s: AppState) => void) => {
  cb(cachedState)
  const handler = () => cb({ ...cachedState })
  window.addEventListener(AUTH_CHANGE_EVENT, handler)
  return () => window.removeEventListener(AUTH_CHANGE_EVENT, handler)
}

export const loadAppState = (): AppState => cachedState
export const loadSettings = (): AppSettings => cachedSettings

export const saveAppState = (state: AppState) => {
  cachedState = { ...state, wallpaperUrl: cachedSettings.wallpaperUrl }
  const u = auth.currentUser
  if (!u) return
  const data: any = {
    activated: state.activated,
    balance: state.balance,
    todayEarnings: state.todayEarnings,
    completedTasks: state.completedTasks,
    adsClaimed: state.adsClaimed,
    adsTodayEarned: state.adsTodayEarned,
    dividendClaimedAt: state.dividendClaimedAt,
    lastTaskResetAt: state.lastTaskResetAt,
  }
  if (state.user) {
    data.fullName = state.user.fullName
    data.username = state.user.username
    data.email = state.user.email
  }
  void updateDoc(userDoc(u.uid), data)
}

export const patchAppState = (patch: Partial<AppState>): AppState => {
  const next = { ...cachedState, ...patch }
  cachedState = next
  const u = auth.currentUser
  if (u) {
    const { user, wallpaperUrl, ...rest } = patch as any
    // only persist user-owned fields
    const allowed: any = {}
    const keys = [
      'activated',
      'balance',
      'todayEarnings',
      'completedTasks',
      'adsClaimed',
      'adsTodayEarned',
      'dividendClaimedAt',
      'lastTaskResetAt',
      'fullName',
      'username',
    ]
    for (const k of keys) {
      if (k in rest) allowed[k] = (rest as any)[k]
    }
    if (Object.keys(allowed).length > 0) {
      void updateDoc(userDoc(u.uid), allowed)
    }
  }
  return next
}

export const ensureTaskReset = () => {
  const reset = applyTaskReset(cachedState)
  if (reset !== cachedState) {
    patchAppState({
      todayEarnings: reset.todayEarnings,
      completedTasks: reset.completedTasks,
      adsClaimed: reset.adsClaimed,
      adsTodayEarned: reset.adsTodayEarned,
      lastTaskResetAt: reset.lastTaskResetAt,
    })
  }
  return cachedState
}

export const getUserInitials = (username?: string | null) => {
  const name = (username || 'U').trim()
  if (!name) return 'U'
  return name.slice(0, 2).toUpperCase()
}

// legacy compat (no longer used for storage)
export const loadAccounts = () => []
export const hashPassword = async (_password: string) => ''
export const findAccountByEmail = (_email: string) => undefined

export type AuthResult =
  | { ok: true; user: AppUser }
  | { ok: false; error: string }

const friendlyAuthError = (err: any): string => {
  const code = err?.code || ''
  if (code === 'auth/email-already-in-use')
    return 'An account with this email already exists. Please log in.'
  if (code === 'auth/invalid-email') return 'Please enter a valid email address.'
  if (code === 'auth/weak-password')
    return 'Password must be at least 6 characters long.'
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found')
    return 'Incorrect email or password.'
  if (code === 'auth/too-many-requests')
    return 'Too many attempts. Please try again later.'
  if (code === 'auth/network-request-failed')
    return 'Network error. Please check your connection.'
  return err?.message || 'Something went wrong. Please try again.'
}

export const registerAccount = async (input: {
  fullName: string
  username: string
  email: string
  password: string
}): Promise<AuthResult> => {
  const email = input.email.trim()
  const fullName = input.fullName.trim()
  const username = input.username.trim()

  if (!fullName) return { ok: false, error: 'Please enter your full name.' }
  if (!username) return { ok: false, error: 'Please enter a username.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' }
  }
  if (input.password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters long.' }
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, input.password)
    const role = isAdminEmail(email) ? 'admin' : 'user'
    const data = {
      fullName,
      username,
      email: normalizeEmail(email),
      role,
      blocked: false,
      activated: false,
      balance: 20000,
      todayEarnings: 0,
      completedTasks: [],
      adsClaimed: {},
      adsTodayEarned: 0,
      dividendClaimedAt: null,
      createdAt: serverTimestamp(),
    }
    await setDoc(userDoc(cred.user.uid), data)
    const user: AppUser = { uid: cred.user.uid, fullName, username, email: normalizeEmail(email), role, blocked: false }
    cachedState = { ...DEFAULT_APP_STATE, user }
    notifyAuth()
    return { ok: true, user }
  } catch (err: any) {
    return { ok: false, error: friendlyAuthError(err) }
  }
}

export const loginAccount = async (
  email: string,
  password: string
): Promise<AuthResult> => {
  const trimmedEmail = email.trim()
  if (!trimmedEmail) return { ok: false, error: 'Please enter your email.' }
  if (!password) return { ok: false, error: 'Please enter your password.' }

  try {
    const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password)
    const snap = await getDoc(userDoc(cred.user.uid))
    if (snap.exists()) {
      const data = snap.data() as any
      if (data.blocked) {
        await fbSignOut(auth)
        return { ok: false, error: 'This account has been blocked. Contact support.' }
      }
      const user: AppUser = {
        uid: cred.user.uid,
        fullName: data.fullName || '',
        username: data.username || '',
        email: normalizeEmail(data.email || trimmedEmail),
        role: data.role || (isAdminEmail(trimmedEmail) ? 'admin' : 'user'),
        blocked: !!data.blocked,
      }
      cachedState = { ...mapUserData(cred.user.uid, data), wallpaperUrl: cachedSettings.wallpaperUrl }
      notifyAuth()
      return { ok: true, user }
    } else {
      // first login for admin created in console
      const role = isAdminEmail(trimmedEmail) ? 'admin' : 'user'
      const base = {
        fullName: role === 'admin' ? 'Admin' : 'Member',
        username: trimmedEmail.split('@')[0],
        email: normalizeEmail(trimmedEmail),
        role,
        blocked: false,
        activated: role === 'admin',
        balance: 20000,
        todayEarnings: 0,
        completedTasks: [],
        adsClaimed: {},
        adsTodayEarned: 0,
        dividendClaimedAt: null,
        createdAt: serverTimestamp(),
      }
      await setDoc(userDoc(cred.user.uid), base)
      const user: AppUser = { uid: cred.user.uid, fullName: base.fullName, username: base.username, email: base.email, role: role as any }
      cachedState = { ...DEFAULT_APP_STATE, user, activated: base.activated }
      notifyAuth()
      return { ok: true, user }
    }
  } catch (err: any) {
    return { ok: false, error: friendlyAuthError(err) }
  }
}

export const signOut = () => {
  void fbSignOut(auth)
  cachedState = { ...DEFAULT_APP_STATE, wallpaperUrl: cachedSettings.wallpaperUrl }
  notifyAuth()
}

// ----- admin / settings -----
export const subscribeSettings = (cb: (s: AppSettings) => void) => {
  ensureSettingsListener()
  cb(cachedSettings)
  const handler = () => cb(cachedSettings)
  window.addEventListener(SETTINGS_CHANGE_EVENT, handler)
  return () => window.removeEventListener(SETTINGS_CHANGE_EVENT, handler)
}

export const saveSettings = async (settings: AppSettings) => {
  await setDoc(settingsDoc(), settings, { merge: true })
}

export const subscribeUsers = (cb: (users: UserRecord[]) => void) => {
  const q = collection(db, 'users')
  return onSnapshot(q, (snap) => {
    const users: UserRecord[] = snap.docs.map((d) => {
      const data = d.data() as any
      return {
        uid: d.id,
        fullName: data.fullName || '',
        username: data.username || '',
        email: data.email || '',
        role: data.role || (isAdminEmail(data.email) ? 'admin' : 'user'),
        blocked: !!data.blocked,
        activated: !!data.activated,
        balance: typeof data.balance === 'number' ? data.balance : 0,
        createdAt: data.createdAt?.toMillis?.() || 0,
      }
    })
    cb(users)
  })
}

export const adminUpdateUser = async (
  uid: string,
  patch: Partial<Pick<UserRecord, 'blocked' | 'activated' | 'balance' | 'fullName' | 'username'>>
) => {
  await updateDoc(userDoc(uid), patch as any)
}

export const createWithdrawal = async (input: {
  amount: number
  bank: string
  accountNumber: string
  accountName: string
}) => {
  const u = auth.currentUser
  const s = cachedState
  if (!u || !s.user) throw new Error('Not signed in')
  const ref = await addDoc(collection(db, 'withdrawals'), {
    uid: u.uid,
    email: s.user.email,
    username: s.user.username,
    amount: input.amount,
    bank: input.bank,
    accountNumber: input.accountNumber,
    accountName: input.accountName,
    status: 'pending',
    platform: 'Liora',
    createdAt: serverTimestamp(),
    createdAtMs: Date.now(),
  })
  return ref.id
}

export const subscribeMyWithdrawals = (cb: (items: WithdrawalRecord[]) => void) => {
  const u = auth.currentUser
  if (!u) {
    cb([])
    return () => {}
  }
  const qy = query(collection(db, 'withdrawals'), where('uid', '==', u.uid))
  return onSnapshot(qy, (snap) => {
    const items: WithdrawalRecord[] = snap.docs.map((d) => {
      const data = d.data() as any
      return {
        id: d.id,
        uid: data.uid,
        email: data.email || '',
        username: data.username || '',
        amount: data.amount || 0,
        bank: data.bank || '',
        accountNumber: data.accountNumber || '',
        accountName: data.accountName || '',
        status: data.status || 'pending',
        createdAt: data.createdAt?.toMillis?.() || data.createdAtMs || Date.now(),
        platform: data.platform || 'Liora',
      }
    })
    items.sort((a, b) => b.createdAt - a.createdAt)
    cb(items)
  })
}

export const subscribeAllWithdrawals = (cb: (items: WithdrawalRecord[]) => void) => {
  const qy = collection(db, 'withdrawals') // admin sees all
  return onSnapshot(qy, (snap) => {
    const items: WithdrawalRecord[] = snap.docs.map((d) => {
      const data = d.data() as any
      return {
        id: d.id,
        uid: data.uid,
        email: data.email || '',
        username: data.username || '',
        amount: data.amount || 0,
        bank: data.bank || '',
        accountNumber: data.accountNumber || '',
        accountName: data.accountName || '',
        status: data.status || 'pending',
        createdAt: data.createdAt?.toMillis?.() || data.createdAtMs || Date.now(),
        platform: data.platform || 'Liora',
      }
    })
    items.sort((a, b) => b.createdAt - a.createdAt)
    cb(items)
  })
}

export const adminUpdateWithdrawal = async (
  id: string,
  status: WithdrawalRecord['status']
) => {
  const ref = doc(db, 'withdrawals', id)
  const snap = await getDoc(ref)
  if (!snap.exists()) return
  const data = snap.data() as any
  const prevStatus = data.status || 'pending'
  await updateDoc(ref, { status, processedAt: serverTimestamp() })
  // refund if cancelled and was pending
  if (status === 'rejected' && prevStatus === 'pending') {
    const uid = data.uid
    const amount = Number(data.amount) || 0
    if (uid && amount > 0) {
      const uref = userDoc(uid)
      const usnap = await getDoc(uref)
      if (usnap.exists()) {
        const ub = (usnap.data() as any).balance || 0
        await updateDoc(uref, { balance: ub + amount })
      }
    }
  }
}

// ---- dividend helpers (unchanged) ----
const TASK_RESET_MS = 20 * 60 * 60 * 1000

export const applyTaskReset = (state: AppState, now = Date.now()): AppState => {
  const last = typeof state.lastTaskResetAt === 'number' ? state.lastTaskResetAt : null
  if (last && now - last < TASK_RESET_MS) return state
  return {
    ...state,
    todayEarnings: 0,
    completedTasks: [],
    adsClaimed: {},
    adsTodayEarned: 0,
    lastTaskResetAt: now,
  }
}

const WEEKLY_DIVIDEND_DAY = 4
export const WEEKLY_DIVIDEND_AMOUNT = 20000

export const getNextDividendDate = (from: Date = new Date()) => {
  const next = new Date(from)
  const currentDay = next.getDay()
  let daysUntil = (WEEKLY_DIVIDEND_DAY - currentDay + 7) % 7
  if (daysUntil === 0) daysUntil = 7
  next.setDate(next.getDate() + daysUntil)
  next.setHours(0, 0, 0, 0)
  return next
}

export const formatDividendDate = (date: Date) =>
  date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

export const getDividendStatus = (claimedAt: number | null) => {
  if (!claimedAt) return { claimable: true, maturesAt: null }
  const maturesAt = getNextDividendDate(new Date(claimedAt))
  return { claimable: Date.now() >= maturesAt.getTime(), maturesAt }
}
