import { useState } from 'react';
import {
  Bell,
  ChevronDown,
  Columns2,
  Contrast,
  Database,
  HelpCircle,
  LogIn,
  Menu,
  MessageSquare,
  Moon,
  PhoneCall,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Stethoscope,
  Sun,
  Type,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp, type AppPage } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useOperations } from '../../context/OperationsContext';
import { t } from '../../lib/i18n';
import type { Language, OpsNotification, UserRole } from '../../types';
import { SupabaseDiagnosticsModal } from '../auth/SupabaseDiagnosticsWidget';

const ROLE_BUTTONS: Array<{
  id: UserRole;
  label: string;
  activeCls: string;
}> = [
  { id: 'patient', label: 'Patient', activeCls: 'bg-info text-on-dark border-info' },
  { id: 'provider', label: 'Provider', activeCls: 'bg-care text-on-dark border-care' },
  { id: 'volunteer', label: 'Volunteer', activeCls: 'bg-warning text-strong border-warning' },
  { id: 'admin', label: 'Command Center (Admin)', activeCls: 'bg-emergency text-on-dark border-emergency' },
];

export function Navbar() {
  const {
    page,
    navigate,
    language,
    setLanguage,
    darkMode,
    setDarkMode,
    highContrast,
    setHighContrast,
    largeText,
    setLargeText,
    seniorMode,
    setSeniorMode,
    surgeMode,
    setAboutModalOpen,
    setMapsHelpOpen,
    resetDemoData,
    gmpQuotaExceeded,
  } = useApp();

  const {
    user,
    profile,
    supabaseReady,
    openAuthModal,
  } = useAuth();

  const {
    state,
    activeRole,
    setActiveRole,
    splitDemoMode,
    setSplitDemoMode,
    setPhase2DemoStep,
    unreadNotifCount,
    unresolvedAttentionCount,
    markNotificationsRead,
    clearNotifications,
    resetSampleOperations,
  } = useOperations();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<'alerts' | 'sms'>('alerts');
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);

  const actionReqCount = state.appointments.filter((a) => a.status === 'Action Required').length;
  const upcomingCount = state.appointments.filter(
    (a) => a.status === 'Confirmed' || a.status === 'Pending' || a.status === 'Action Required'
  ).length;

  const navItems: Array<{ id: AppPage; label: string }> = [
    { id: 'home', label: t(language, 'navHome') },
    { id: 'finder', label: t(language, 'navFinder') },
    { id: 'providers', label: 'Doctors' },
    {
      id: 'appointments',
      label: upcomingCount ? `${t(language, 'navAppointments')} (${upcomingCount})` : t(language, 'navAppointments'),
    },
    { id: 'requests', label: 'Requests & Help' },
  ];

  const moreItems: Array<{ id: AppPage; label: string }> = [
    { id: 'guide', label: t(language, 'navGuide') },
    { id: 'directory', label: t(language, 'navDirectory') },
    { id: 'donors', label: 'Blood Requests & Donors' },
    { id: 'dashboard', label: t(language, 'navDashboard') },
    { id: 'welfare', label: t(language, 'navWelfare') },
    { id: 'records', label: t(language, 'navRecords') },
    { id: 'wellness', label: t(language, 'navWellness') },
    { id: 'provider', label: 'Provider Desk Portal' },
    { id: 'volunteer', label: 'Volunteer Task Portal' },
    { id: 'command-center', label: 'Wakanda Command Center' },
  ];

  const handleNotifClick = (notif: OpsNotification) => {
    markNotificationsRead(notif.id);
    setNotifOpen(false);
    setSplitDemoMode(false);
    if (notif.category === 'disruption' || notif.category === 'reschedule') {
      if (notif.targetRoles !== 'all' && notif.targetRoles.includes('patient') && !notif.targetRoles.includes('provider')) {
        setActiveRole('patient');
        navigate('appointments');
      } else {
        navigate(activeRole === 'provider' ? 'provider' : 'appointments');
      }
    } else if (notif.category === 'blood') {
      navigate('donors');
    } else if (notif.category === 'assistance') {
      navigate('requests');
    } else if (notif.category === 'volunteer') {
      setActiveRole('volunteer');
    } else {
      setActiveRole('admin');
    }
  };

  return (
    <header className="sticky top-0 z-40 no-print">
      {gmpQuotaExceeded && (
        <div className="bg-warning text-on-dark px-4 py-2 text-xs font-medium flex items-center justify-between gap-3">
          <span>Using OpenStreetMap fallback while Google Maps daily limit resets.</span>
          <button
            type="button"
            onClick={() => setMapsHelpOpen(true)}
            className="underline font-semibold shrink-0 cursor-pointer"
          >
            Learn more
          </button>
        </div>
      )}

      {surgeMode && (
        <div className="bg-warning-light text-warning border-b border-warning/30 px-4 py-1.5 text-xs font-semibold text-center">
          Busy City Mode Active (Shift+D to turn off) — Sample hospital wait times and bed usage are higher.
        </div>
      )}

      <nav className="bg-nav text-nav-text border-b border-nav-border" aria-label="Primary navigation">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Clean single-line brand wordmark */}
          <button
            type="button"
            onClick={() => {
              setSplitDemoMode(false);
              navigate('home');
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-care via-emerald-600 to-info flex items-center justify-center text-on-dark shrink-0 shadow-sm ring-1 ring-white/20">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M12 20.6C11.7 20.4 4 15.4 4 9.7C4 6.8 6.3 4.5 9.1 4.5C10.7 4.5 11.6 5.3 12 6.1C12.4 5.3 13.3 4.5 14.9 4.5C17.7 4.5 20 6.8 20 9.7C20 15.4 12.3 20.4 12 20.6ZM11 8.3H13V10.3H15V12.3H13V14.3H11V12.3H9V10.3H11V8.3Z"
                />
              </svg>
            </span>
            <span className="inline-flex items-baseline gap-1.5 font-display font-bold text-lg tracking-tight text-on-dark">
              <span>CareConnect</span>
              <span className="font-sans text-xs font-medium tracking-wide text-nav-muted">
                Pune
              </span>
            </span>
          </button>

          {/* Zone 2: Clean single-line primary links + More */}
          <div className="hidden lg:flex items-center gap-5">
            {navItems.map((item) => {
              const active = !splitDemoMode && page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSplitDemoMode(false);
                    navigate(item.id);
                  }}
                  className={`py-2 text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-on-dark font-semibold border-care-bright'
                      : 'text-nav-text/80 hover:text-on-dark border-transparent font-medium'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            <div className="relative group">
              <button
                type="button"
                className={`flex items-center gap-1 py-2 text-sm whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  moreItems.some((m) => m.id === page)
                    ? 'text-on-dark font-semibold border-care-bright'
                    : 'text-nav-text/80 hover:text-on-dark border-transparent font-medium'
                }`}
              >
                <span>More</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <div className="hidden group-hover:block absolute right-0 top-full pt-1 w-56 z-50">
                <div className="bg-surface text-body rounded-xl border border-borderSoft shadow-xl p-1.5 space-y-0.5">
                  {moreItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSplitDemoMode(false);
                        navigate(item.id);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                        page === item.id ? 'bg-care-light text-care font-semibold' : 'hover:bg-pageAlt text-strong'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                  <hr className="border-borderSoft my-1" />
                  <button
                    type="button"
                    onClick={() => setAboutModalOpen(true)}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-pageAlt text-muted cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>About Data &amp; Sources</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetDemoData();
                      resetSampleOperations();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-pageAlt text-muted cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{t(language, 'resetDemo')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Zone 3: Language, Notifications Bell, Theme, and 1 Primary Emergency Action */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center bg-nav-hover border border-nav-border rounded-lg p-0.5 text-xs font-semibold">
              {(['en', 'hi', 'mr'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                    language === lang ? 'bg-care text-on-dark' : 'text-nav-muted hover:text-on-dark'
                  }`}
                >
                  {lang === 'en' ? 'EN' : lang === 'hi' ? 'हि' : 'म'}
                </button>
              ))}
            </div>

            {/* Notification Bell + Simulated SMS Drawer */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setA11yOpen(false);
                }}
                aria-label="Notifications and simulated alerts"
                className="relative p-2 rounded-lg bg-nav-hover border border-nav-border text-nav-text hover:border-care-bright cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-warning text-strong text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[min(360px,calc(100vw-2rem))] bg-surface text-body rounded-2xl border border-borderSoft shadow-2xl p-3 space-y-2.5 z-50">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1 text-xs">
                      <button
                        type="button"
                        onClick={() => setNotifTab('alerts')}
                        className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                          notifTab === 'alerts' ? 'bg-nav text-on-dark' : 'bg-surfaceSoft text-muted'
                        }`}
                      >
                        Alerts ({unreadNotifCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifTab('sms')}
                        className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer flex items-center gap-1 ${
                          notifTab === 'sms' ? 'bg-nav text-on-dark' : 'bg-surfaceSoft text-muted'
                        }`}
                      >
                        <MessageSquare className="w-3 h-3" /> SMS Log ({state.messagesLog.length})
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-muted hover:text-strong cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {notifTab === 'alerts' ? (
                    <>
                      <div className="flex items-center justify-between text-[11px] text-muted px-0.5">
                        <span>Click any alert to jump to action</span>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => markNotificationsRead()} className="text-info hover:underline cursor-pointer">
                            Mark read
                          </button>
                          <button type="button" onClick={clearNotifications} className="hover:underline cursor-pointer">
                            Clear
                          </button>
                        </div>
                      </div>
                      <div className="space-y-1.5 max-h-72 overflow-y-auto text-xs">
                        {state.notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => handleNotifClick(n)}
                            className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                              n.read
                                ? 'bg-surfaceSoft border-borderSoft text-muted'
                                : n.category === 'disruption'
                                ? 'bg-warning-light border-warning/40 text-strong'
                                : 'bg-info-light/60 border-info-border text-strong'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-xs">{n.title}</strong>
                              <span className="text-[10px] tabular-nums shrink-0">
                                {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-[11px] opacity-90 mt-0.5">{n.body}</p>
                          </button>
                        ))}
                        {state.notifications.length === 0 && (
                          <div className="p-4 text-center text-muted">No alerts right now.</div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="space-y-1.5 max-h-72 overflow-y-auto text-xs">
                      {state.messagesLog.map((m) => (
                        <div key={m.id} className="p-2.5 rounded-xl bg-surfaceSoft border border-borderSoft space-y-1">
                          <div className="flex items-center justify-between font-semibold text-strong">
                            <span>{m.channel} → {m.recipient}</span>
                            <span className="text-[10px] text-muted">{m.phone}</span>
                          </div>
                          <p className="text-[11px] text-body">{m.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setA11yOpen((v) => !v);
                  setNotifOpen(false);
                }}
                aria-label="Reading & display settings"
                className="p-2 rounded-lg bg-nav-hover border border-nav-border text-nav-text hover:border-care-bright cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              {a11yOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-surface text-body rounded-xl border border-borderSoft shadow-xl p-3 space-y-1.5 z-50">
                  <div className="text-xs font-bold text-strong pb-1">Reading Comfort</div>
                  <button
                    type="button"
                    onClick={() => setDarkMode(!darkMode)}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-pageAlt text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2"><Moon className="w-3.5 h-3.5" /> Dark Screen</span>
                    <span className="font-semibold text-care">{darkMode ? 'ON' : 'OFF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHighContrast(!highContrast)}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-pageAlt text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2"><Contrast className="w-3.5 h-3.5" /> High Contrast</span>
                    <span className="font-semibold text-care">{highContrast ? 'ON' : 'OFF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLargeText(!largeText)}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-pageAlt text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2"><Type className="w-3.5 h-3.5" /> Larger Text</span>
                    <span className="font-semibold text-care">{largeText ? 'ON' : 'OFF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeniorMode(!seniorMode)}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-pageAlt text-xs cursor-pointer"
                  >
                    <span>Senior-Friendly Mode</span>
                    <span className="font-semibold text-care">{seniorMode ? 'ON' : 'OFF'}</span>
                  </button>
                  <hr className="border-borderSoft my-1" />
                  <div className="text-[11px] font-bold text-muted uppercase tracking-wide px-1">
                    System &amp; Storage
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setA11yOpen(false);
                      setDiagnosticsOpen(true);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-pageAlt text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Database className="w-3.5 h-3.5 text-info" /> Supabase Status
                    </span>
                    <span className={`font-semibold ${supabaseReady ? 'text-care' : 'text-warning'}`}>
                      {supabaseReady ? 'READY' : 'TEST'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openAuthModal('sign_in')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-nav-hover hover:border-care-bright border border-nav-border text-nav-text text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? (
                <>
                  <UserCheck className="w-3.5 h-3.5 text-care-bright" />
                  <span className="max-w-[110px] truncate">
                    {profile?.full_name || (user.user_metadata?.full_name as string) || user.email?.split('@')[0]}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 text-care-bright" />
                  <span>Sign In</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setSplitDemoMode(false);
                navigate('emergency');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emergency hover:bg-emergency-dark text-on-dark text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{t(language, 'navEmergency')}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
              className="lg:hidden p-2 rounded-lg bg-nav-hover border border-nav-border text-nav-text cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-nav-border bg-nav px-4 py-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-nav-muted">Language</span>
              <div className="flex items-center gap-1">
                {(['en', 'hi', 'mr'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                      language === lang ? 'bg-care text-on-dark' : 'bg-nav-hover text-nav-muted'
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[...navItems, ...moreItems].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSplitDemoMode(false);
                    navigate(item.id);
                    setMobileOpen(false);
                  }}
                  className={`text-left px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                    page === item.id ? 'bg-care text-on-dark' : 'bg-nav-hover text-nav-text'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Role Workspace Switcher + Demo Controls Bar */}
      <div className="bg-surface/95 backdrop-blur border-b border-borderSoft shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-muted mr-1 hidden sm:inline">
              View Role:
            </span>
            {ROLE_BUTTONS.map((role) => {
              const isActive = !splitDemoMode && activeRole === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setActiveRole(role.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isActive
                      ? role.activeCls
                      : 'bg-surfaceSoft border-borderSoft text-strong hover:bg-pageAlt'
                  }`}
                >
                  {role.id === 'patient' && <UserCheck className="w-3.5 h-3.5" />}
                  {role.id === 'provider' && <Stethoscope className="w-3.5 h-3.5" />}
                  {role.id === 'volunteer' && <Users className="w-3.5 h-3.5" />}
                  {role.id === 'admin' && <ShieldAlert className="w-3.5 h-3.5" />}
                  <span>{role.label}</span>
                  {role.id === 'patient' && actionReqCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-warning text-strong text-[10px] font-extrabold tabular-nums">
                      {actionReqCount}
                    </span>
                  )}
                  {role.id === 'admin' && unresolvedAttentionCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-white/90 text-emergency text-[10px] font-extrabold tabular-nums">
                      {unresolvedAttentionCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSplitDemoMode(!splitDemoMode)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                splitDemoMode
                  ? 'bg-nav text-on-dark border-nav'
                  : 'bg-surfaceSoft border-borderSoft text-strong hover:bg-pageAlt'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5 text-info" />
              <span>{splitDemoMode ? 'Exit Split-Screen' : 'Split-Screen Demo'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPhase2DemoStep(0)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-care text-on-dark text-xs font-bold whitespace-nowrap shrink-0 hover:bg-care-dark cursor-pointer"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Run Phase 2 Demo</span>
            </button>

            <button
              type="button"
              onClick={resetSampleOperations}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surfaceSoft border border-borderSoft text-xs font-medium text-muted hover:text-strong whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Sample Data</span>
            </button>
          </div>
        </div>
      </div>
      <SupabaseDiagnosticsModal
        open={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
      />
    </header>
  );
}
