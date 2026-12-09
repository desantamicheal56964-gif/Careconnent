import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PUNE_AREA_PRESETS } from '../../lib/geo';
import { SUPABASE_SCHEMA_SQL } from '../../lib/supabase';
import type { UserRole } from '../../types';
import { Button, Modal, TagBadge } from '../ui/Primitives';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SignInModal() {
  const {
    user,
    profile,
    signInRecords,
    loading,
    supabaseReady,
    missingTables,
    authModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    submitSignIn,
    submitSignUp,
    signOut,
    refreshAccountData,
    retrySupabaseConfig,
  } = useAuth();

  const [mode, setMode] = useState<'sign_in' | 'sign_up'>(authModalMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('Kondhwa');
  const [role, setRole] = useState<UserRole>('patient');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showSqlHelp, setShowSqlHelp] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    setMode(authModalMode);
    setErrorMsg(null);
    setInfoMsg(null);
  }, [authModalMode, authModalOpen]);

  useEffect(() => {
    if (missingTables) setShowSqlHelp(true);
  }, [missingTables]);

  useEffect(() => {
    if (authModalOpen && !supabaseReady) {
      void retrySupabaseConfig();
    }
  }, [authModalOpen, supabaseReady, retrySupabaseConfig]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'sign_up' && fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        phone: phone.trim(),
        area,
        role,
      };
      const result = mode === 'sign_up' ? await submitSignUp(payload) : await submitSignIn(payload);

      if (!result.ok) {
        setErrorMsg(result.error || 'Authentication failed. Please verify your credentials.');
        return;
      }

      if (result.missingTables) {
        setShowSqlHelp(true);
      }
      setInfoMsg(result.message || 'Saved successfully.');
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <Modal
      open={authModalOpen}
      onClose={closeAuthModal}
      title={user ? 'My CareConnect Account' : mode === 'sign_up' ? 'Create Account' : 'Sign In to CareConnect'}
    >
      <div className="space-y-4 text-xs">
        {!loading && !supabaseReady && (
          <div className="p-3 rounded-xl bg-warning-light border border-warning/40 text-strong space-y-2">
            <p>
              Add <code>VITE_SUPABASE_URL</code> (or <code>SUPABASE_URL</code>) and{' '}
              <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (or <code>VITE_SUPABASE_ANON_KEY</code> /{' '}
              <code>SUPABASE_ANON_KEY</code>) to your environment secrets to enable account storage.
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                const ok = await retrySupabaseConfig();
                if (!ok) {
                  setErrorMsg('Supabase environment variables are still not detected on the server.');
                } else {
                  setErrorMsg(null);
                }
              }}
            >
              Check Connection
            </Button>
          </div>
        )}

        {/* Signed-in Account View */}
        {user ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-care-light border border-care-border space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm text-strong">
                  <CheckCircle2 className="w-4 h-4 text-care" />
                  <span>{profile?.full_name || (user.user_metadata?.full_name as string) || user.email}</span>
                </div>
                <TagBadge tone="care">{profile?.role || (user.user_metadata?.role as string) || 'patient'}</TagBadge>
              </div>
              <div className="text-muted flex flex-wrap gap-3">
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-info" /> {user.email}
                </span>
                {(profile?.phone || (user.user_metadata?.phone as string)) && (
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-care" />{' '}
                    {profile?.phone || (user.user_metadata?.phone as string)}
                  </span>
                )}
                {(profile?.area || (user.user_metadata?.area as string)) && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-info" />{' '}
                    {profile?.area || (user.user_metadata?.area as string)}, Pune
                  </span>
                )}
              </div>
            </div>

            {infoMsg && (
              <div className="p-3 rounded-xl bg-info-light border border-info-border text-strong font-medium">
                {infoMsg}
              </div>
            )}

            {/* Stored Sign-In History */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-strong">Recent Sign-In Entries ({signInRecords.length})</h3>
                <button
                  type="button"
                  onClick={() => void refreshAccountData()}
                  className="text-info font-semibold hover:underline cursor-pointer"
                >
                  Refresh
                </button>
              </div>
              {signInRecords.length > 0 ? (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {signInRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-2.5 rounded-lg bg-surfaceSoft border border-borderSoft flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-strong">
                          {rec.full_name} · <span className="capitalize">{rec.role}</span>
                        </div>
                        <div className="text-[11px] text-muted">
                          {rec.area || 'Pune'} {rec.phone ? `· ${rec.phone}` : ''}
                        </div>
                      </div>
                      <div className="text-right">
                        <TagBadge tone={rec.auth_action === 'sign_up' ? 'care' : 'info'}>
                          {rec.auth_action === 'sign_up' ? 'Registered' : 'Signed In'}
                        </TagBadge>
                        <div className="text-[10px] text-muted mt-0.5 tabular-nums">
                          {new Date(rec.signed_in_at).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-surfaceSoft border border-borderSoft text-muted">
                  No entries loaded yet from <code>sign_in_records</code>.
                </div>
              )}
            </div>

            {showSqlHelp && (
              <div className="p-3.5 rounded-xl bg-warning-light border border-warning/40 space-y-2">
                <div className="font-bold text-strong">
                  One-time table setup needed in Supabase SQL Editor
                </div>
                <p className="text-body">
                  Your login succeeded, but <code>public.user_profiles</code> and <code>public.sign_in_records</code> do not exist yet in your project. Copy and run this SQL once in Supabase SQL Editor, then click Refresh.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="warning" onClick={() => void handleCopySql()}>
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    <span>{copiedSql ? 'SQL Copied!' : 'Copy SQL Schema'}</span>
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void refreshAccountData()}>
                    Verify &amp; Refresh
                  </Button>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-borderSoft">
              <Button variant="secondary" onClick={closeAuthModal}>
                Close
              </Button>
              <Button variant="emergency" onClick={() => void signOut()}>
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </Button>
            </div>
          </div>
        ) : (
          /* Sign In / Register Form */
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surfaceSoft border border-borderSoft">
              <button
                type="button"
                onClick={() => {
                  setMode('sign_in');
                  openAuthModal('sign_in');
                }}
                className={`py-2 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'sign_in' ? 'bg-nav text-on-dark' : 'text-strong hover:bg-pageAlt'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" /> Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('sign_up');
                  openAuthModal('sign_up');
                }}
                className={`py-2 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'sign_up' ? 'bg-care text-on-dark' : 'text-strong hover:bg-pageAlt'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" /> Create Account
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-emergency-light border border-emergency/30 text-emergency font-semibold">
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="p-3 rounded-xl bg-care-light border border-care-border text-strong font-medium">
                {infoMsg}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-strong mb-1">
                    Full Name {mode === 'sign_up' ? '*' : '(stored on sign-in)'}
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required={mode === 'sign_up'}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Aarav Kulkarni"
                      className="w-full pl-8 pr-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-strong mb-1">Phone Number</label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98220 44110"
                      className="w-full pl-8 pr-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-strong mb-1">Email Address *</label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-8 pr-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-strong mb-1">Password * (min 6 characters)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-strong mb-1">Pune Area</label>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  >
                    {PUNE_AREA_PRESETS.map((p) => (
                      <option key={p.name} value={p.name}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-strong mb-1">Account Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
                  >
                    <option value="patient">Patient / Family</option>
                    <option value="provider">Provider / Hospital Desk</option>
                    <option value="volunteer">Community Volunteer</option>
                    <option value="admin">Command Officer</option>
                  </select>
                </div>
              </div>

              <Button
                type="submit"
                variant={mode === 'sign_up' ? 'care' : 'info'}
                disabled={submitting || loading || !supabaseReady}
                className="w-full"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Saving...'
                    : mode === 'sign_up'
                    ? 'Create Account & Save Details'
                    : 'Sign In & Save Details'}
                </span>
              </Button>
            </form>

            {showSqlHelp && (
              <div className="p-3.5 rounded-xl bg-warning-light border border-warning/40 space-y-2">
                <div className="font-bold text-strong">Create Supabase tables (`user_profiles` &amp; `sign_in_records`)</div>
                <p className="text-body">
                  Copy and run this SQL once in your Supabase Dashboard → SQL Editor so sign-in rows save into your tables.
                </p>
                <Button size="sm" variant="warning" onClick={() => void handleCopySql()}>
                  <ClipboardCopy className="w-3.5 h-3.5" />
                  <span>{copiedSql ? 'Copied SQL!' : 'Copy SQL Setup Script'}</span>
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
