import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CalendarX2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  MapPin,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Truck,
  Undo2,
  Users,
} from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import { runOperationsIntegrityChecks } from '../lib/__tests__/operationsChecks';
import { estimateAreaDistanceKm } from '../lib/matching';
import type { OpsDoctor } from '../types';
import { Button, Card, TagBadge } from '../components/ui/Primitives';
import { MarkUnavailableDialog } from '../components/ops/MarkUnavailableDialog';

const TRACKED_PUNE_AREAS = [
  'Camp',
  'Hadapsar',
  'Kondhwa',
  'Kothrud',
  'Erandwane / Deccan',
  'Shivajinagar',
  'Baner',
  'Viman Nagar',
  'Pimpri-Chinchwad',
];

function MiniDonut({
  pending,
  resolved,
  cancelled,
}: {
  pending: number;
  resolved: number;
  cancelled: number;
}) {
  const total = Math.max(1, pending + resolved + cancelled);
  const r = 30;
  const c = 2 * Math.PI * r;
  const pLen = (pending / total) * c;
  const rLen = (resolved / total) * c;
  const cLen = (cancelled / total) * c;

  return (
    <div className="flex items-center gap-4">
      <svg width="78" height="78" viewBox="0 0 78 78" className="-rotate-90 shrink-0" aria-label="Disrupted appointments breakdown">
        <circle cx="39" cy="39" r={r} fill="none" stroke="var(--border-soft)" strokeWidth="10" />
        {resolved > 0 && (
          <circle
            cx="39"
            cy="39"
            r={r}
            fill="none"
            stroke="var(--care)"
            strokeWidth="10"
            strokeDasharray={`${rLen} ${c}`}
            strokeDashoffset={0}
          />
        )}
        {pending > 0 && (
          <circle
            cx="39"
            cy="39"
            r={r}
            fill="none"
            stroke="var(--warning)"
            strokeWidth="10"
            strokeDasharray={`${pLen} ${c}`}
            strokeDashoffset={-rLen}
          />
        )}
        {cancelled > 0 && (
          <circle
            cx="39"
            cy="39"
            r={r}
            fill="none"
            stroke="var(--slate-muted)"
            strokeWidth="10"
            strokeDasharray={`${cLen} ${c}`}
            strokeDashoffset={-(rLen + pLen)}
          />
        )}
      </svg>
      <div className="text-[11px] space-y-1 tabular-nums">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-warning inline-block" />
          <span className="text-muted">Pending:</span>
          <strong className="text-strong">{pending}</strong>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-care inline-block" />
          <span className="text-muted">Rescheduled:</span>
          <strong className="text-strong">{resolved}</strong>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-slate-muted inline-block" />
          <span className="text-muted">Cancelled:</span>
          <strong className="text-strong">{cancelled}</strong>
        </div>
      </div>
    </div>
  );
}

export function CommandCenterPage({ compact = false }: { compact?: boolean }) {
  const {
    state,
    attentionItems,
    unresolvedAttentionCount,
    criticalAttentionCount,
    affectedStats,
    markDoctorAvailable,
    acknowledgeAttention,
    resolveAttention,
    simulatePatientResponses,
    advanceBloodStatus,
    advanceAssistanceStatus,
    assignNearestVolunteer,
    escalateAppointment,
    triggerEmergencySurge,
    addCriticalBloodScenario,
    addVolunteerShortageScenario,
    resetSampleOperations,
    setActiveRole,
  } = useOperations();

  const [nowClock, setNowClock] = useState(() => new Date());
  const [selectedArea, setSelectedArea] = useState<string>('All');
  const [kpiFocus, setKpiFocus] = useState<string>('all');
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterStatusFilter, setRosterStatusFilter] = useState<'All' | 'Available' | 'Busy' | 'Unavailable'>('All');
  const [kanbanTab, setKanbanTab] = useState<'assistance' | 'blood'>('assistance');
  const [scenarioOpen, setScenarioOpen] = useState(true);
  const [checksOpen, setChecksOpen] = useState(false);
  const [unavailDialogDoc, setUnavailDialogDoc] = useState<OpsDoctor | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const availableDoctors = useMemo(
    () => state.doctors.filter((d) => d.availabilityStatus !== 'Unavailable' && d.availabilityStatus !== 'On Leave'),
    [state.doctors]
  );
  const unavailableDoctors = useMemo(
    () => state.doctors.filter((d) => d.availabilityStatus === 'Unavailable' || d.availabilityStatus === 'On Leave'),
    [state.doctors]
  );
  const pendingBlood = useMemo(
    () => state.bloodRequests.filter((b) => b.status !== 'Fulfilled' && b.status !== 'Cancelled' && b.status !== 'Expired'),
    [state.bloodRequests]
  );
  const criticalBloodCount = useMemo(
    () => pendingBlood.filter((b) => b.urgency === 'Critical').length,
    [pendingBlood]
  );
  const pendingAssistance = useMemo(
    () => state.assistanceRequests.filter((a) => a.status !== 'Completed' && a.status !== 'Cancelled'),
    [state.assistanceRequests]
  );
  const availableVolunteers = useMemo(
    () => state.volunteers.filter((v) => v.availability === 'Available'),
    [state.volunteers]
  );
  const openOrUnassignedTasks = useMemo(
    () => state.helpTasks.filter((t) => t.status === 'Open' || t.status === 'Unassigned'),
    [state.helpTasks]
  );
  const unassignedTasks = useMemo(
    () => state.helpTasks.filter((t) => t.status === 'Unassigned'),
    [state.helpTasks]
  );

  const situationSummary = useMemo(() => {
    const parts: string[] = [];
    if (affectedStats.total > 0) {
      parts.push(
        `${affectedStats.total} appointment(s) disrupted by doctor unavailability (${affectedStats.pending} still pending, ${affectedStats.resolved} resolved)`
      );
    } else {
      parts.push('All scheduled appointments operating normally (0 disruptions)');
    }
    if (criticalBloodCount > 0) {
      parts.push(`${criticalBloodCount} critical blood request(s) active`);
    }
    parts.push(`${pendingAssistance.length} pending assistance request(s)`);
    parts.push(`${availableVolunteers.length} volunteer(s) available across Pune`);
    return parts.join('; ') + '.';
  }, [affectedStats, criticalBloodCount, pendingAssistance.length, availableVolunteers.length]);

  const filteredDoctors = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    return state.doctors.filter((d) => {
      if (selectedArea !== 'All' && d.hospitalArea !== selectedArea) return false;
      if (rosterStatusFilter !== 'All' && d.availabilityStatus !== rosterStatusFilter) return false;
      if (q && !`${d.name} ${d.specialty} ${d.hospitalName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.doctors, selectedArea, rosterStatusFilter, rosterSearch]);

  const disruptedAppointments = useMemo(() => {
    return state.appointments.filter((a) => {
      if (a.status !== 'Action Required' && !a.disruptedAt) return false;
      if (selectedArea !== 'All' && a.hospitalArea !== selectedArea) return false;
      return true;
    });
  }, [state.appointments, selectedArea]);

  const areaHeatStats = useMemo(() => {
    return TRACKED_PUNE_AREAS.map((area) => {
      const disruptions = state.appointments.filter(
        (a) => a.status === 'Action Required' && a.hospitalArea === area
      ).length;
      const requests =
        state.assistanceRequests.filter((r) => r.status !== 'Completed' && r.area === area).length +
        state.bloodRequests.filter((r) => r.status !== 'Fulfilled' && r.area === area).length;
      const vols = state.volunteers.filter((v) => v.availability === 'Available' && v.area === area).length;
      const load = disruptions * 2 + requests;
      return { area, disruptions, requests, vols, load };
    });
  }, [state.appointments, state.assistanceRequests, state.bloodRequests, state.volunteers]);

  const integrityCheckResult = useMemo(
    () => (checksOpen ? runOperationsIntegrityChecks(state.appointments) : null),
    [checksOpen, state.appointments]
  );

  const meeraDoc = state.doctors.find((d) => d.id === 'doc_meera_deshpande') ?? state.doctors[0];

  return (
    <div className={`${compact ? 'p-3' : 'max-w-[1440px] mx-auto px-4 sm:px-6 py-5'} space-y-5`}>
      {/* War Room Header */}
      <div className="rounded-2xl bg-nav text-on-dark border border-nav-border p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emergency text-on-dark text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
                LIVE
              </span>
              <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-on-dark">
                Wakanda Medical Response System
              </h1>
              <TagBadge tone="navy">Sample data / Simulated action</TagBadge>
            </div>
            <p className="text-xs text-nav-muted mt-1">
              City Medical Operations Command Center — Pune Metro Region (Shared live store across Patient, Provider &amp; Volunteer)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
            <div className="px-3 py-1.5 rounded-xl bg-nav-hover border border-nav-border font-mono text-nav-text flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-care-bright" />
              <span>{nowClock.toLocaleTimeString('en-IN', { hour12: false })} IST</span>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setChecksOpen((v) => !v)}>
              {checksOpen ? 'Hide Self-Checks' : 'Run Store Checks'}
            </Button>
          </div>
        </div>

        {/* Situation Summary */}
        <div className="p-3 rounded-xl bg-nav-hover border border-nav-border text-xs text-nav-text flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong className="text-care-bright">Situation Summary: </strong>
            <span>{situationSummary}</span>
          </div>
          {selectedArea !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedArea('All')}
              className="text-care-bright underline font-semibold cursor-pointer"
            >
              Area Filter: {selectedArea} (Clear)
            </button>
          )}
        </div>
      </div>

      {/* Automated Integrity Check Drawer (E8 verification) */}
      {checksOpen && integrityCheckResult && (
        <Card className="p-4 space-y-2 text-xs border-care">
          <div className="flex items-center justify-between">
            <div className="font-bold text-sm text-strong flex items-center gap-2">
              <CheckCircle2 className={`w-4 h-4 ${integrityCheckResult.allPassed ? 'text-care' : 'text-emergency'}`} />
              Automated State &amp; Matching Integrity Assertions ({integrityCheckResult.results.filter((r) => r.passed).length}/{integrityCheckResult.results.length} Passed)
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {integrityCheckResult.results.map((r) => (
              <div key={r.name} className={`p-2.5 rounded-xl border ${r.passed ? 'bg-care-light/40 border-care-border' : 'bg-emergency-light border-emergency-border'}`}>
                <div className="font-bold text-strong">{r.passed ? 'PASS' : 'FAIL'}: {r.name}</div>
                <div className="text-[11px] text-muted mt-0.5">{r.detail}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 1. TOP KPI STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 tabular-nums">
        {[
          {
            id: 'doctors',
            label: 'Available Doctors',
            val: `${availableDoctors.length}/${state.doctors.length}`,
            sub: 'On duty today',
            tone: 'text-care',
            spark: 'M2 12 L10 9 L18 11 L26 6 L34 7',
          },
          {
            id: 'unavail',
            label: 'Unavailable Doctors',
            val: String(unavailableDoctors.length),
            sub: unavailableDoctors.length > 0 ? 'Disruption active' : 'Full roster active',
            tone: unavailableDoctors.length > 0 ? 'text-warning' : 'text-strong',
            spark: 'M2 10 L10 10 L18 8 L26 4 L34 6',
          },
          {
            id: 'disrupted',
            label: 'Disrupted Visits',
            val: `${affectedStats.pending}`,
            sub: `${affectedStats.resolved} resolved`,
            tone: affectedStats.pending > 0 ? 'text-warning' : 'text-care',
            spark: 'M2 5 L10 4 L18 9 L26 11 L34 13',
          },
          {
            id: 'assistance',
            label: 'Assistance Open',
            val: String(pendingAssistance.length),
            sub: 'Ambulance / O2 / Care',
            tone: pendingAssistance.some((a) => a.urgency === 'Critical') ? 'text-emergency' : 'text-info',
            spark: 'M2 12 L10 8 L18 9 L26 5 L34 6',
          },
          {
            id: 'blood',
            label: 'Blood Requests',
            val: String(pendingBlood.length),
            sub: `${criticalBloodCount} critical`,
            tone: criticalBloodCount > 0 ? 'text-emergency' : 'text-strong',
            spark: 'M2 11 L10 9 L18 6 L26 8 L34 5',
          },
          {
            id: 'volunteers',
            label: 'Volunteers Free',
            val: `${availableVolunteers.length}/${state.volunteers.length}`,
            sub: `${openOrUnassignedTasks.length} open tasks`,
            tone: 'text-care',
            spark: 'M2 10 L10 7 L18 8 L26 5 L34 4',
          },
          {
            id: 'overdue',
            label: 'Unassigned / Alerts',
            val: String(unresolvedAttentionCount),
            sub: `${criticalAttentionCount} critical`,
            tone: criticalAttentionCount > 0 ? 'text-emergency' : unresolvedAttentionCount > 0 ? 'text-warning' : 'text-care',
            spark: 'M2 9 L10 11 L18 7 L26 6 L34 8',
          },
        ].map((kpi) => (
          <button
            key={kpi.id}
            type="button"
            onClick={() => setKpiFocus((cur) => (cur === kpi.id ? 'all' : kpi.id))}
            className={`text-left p-3.5 rounded-2xl bg-surface border transition-all cursor-pointer ${
              kpiFocus === kpi.id ? 'border-info ring-2 ring-info/30' : 'border-borderSoft hover:border-info/50'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-muted truncate">{kpi.label}</span>
              <svg width="36" height="16" viewBox="0 0 36 16" className="opacity-70 shrink-0" aria-hidden="true">
                <path d={kpi.spark} fill="none" stroke="currentColor" strokeWidth="1.8" className={kpi.tone} />
              </svg>
            </div>
            <div className={`text-xl font-extrabold mt-1 ${kpi.tone}`}>{kpi.val}</div>
            <div className="text-[10px] text-muted mt-0.5 truncate">{kpi.sub}</div>
          </button>
        ))}
      </div>

      {/* 9. COLLAPSIBLE PRESENTER SCENARIO CONTROLS */}
      <Card className="p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setScenarioOpen((v) => !v)}
            className="font-bold text-strong flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-info" />
            <span>Presenter Scenario Controls (Instant Live Simulations)</span>
            {scenarioOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <Button size="sm" variant="ghost" onClick={resetSampleOperations}>
            <RotateCcw className="w-3.5 h-3.5" /> Reset All Sample Data
          </Button>
        </div>

        {scenarioOpen && (
          <div className="flex flex-wrap gap-2 pt-3 mt-2 border-t border-borderSoft">
            {meeraDoc && meeraDoc.availabilityStatus !== 'Unavailable' ? (
              <Button size="sm" variant="warning" onClick={() => setUnavailDialogDoc(meeraDoc)}>
                <CalendarX2 className="w-3.5 h-3.5" /> Trigger Doctor Unavailability (Dr. Meera)
              </Button>
            ) : meeraDoc ? (
              <Button size="sm" variant="care" onClick={() => markDoctorAvailable(meeraDoc.id)}>
                <Undo2 className="w-3.5 h-3.5" /> Restore Dr. Meera Available
              </Button>
            ) : null}
            <Button size="sm" variant="emergency" onClick={triggerEmergencySurge}>
              <Activity className="w-3.5 h-3.5" /> Simulate Emergency Surge
            </Button>
            <Button size="sm" variant="emergency" onClick={addCriticalBloodScenario}>
              <Droplets className="w-3.5 h-3.5" /> Add Critical Blood Request
            </Button>
            <Button size="sm" variant="warning" onClick={addVolunteerShortageScenario}>
              <Users className="w-3.5 h-3.5" /> Add Volunteer Shortage
            </Button>
            <Button
              size="sm"
              variant="care"
              disabled={affectedStats.pending === 0}
              onClick={() => simulatePatientResponses(2)}
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Simulate Patient Responses ({affectedStats.pending} pending)
            </Button>
          </div>
        )}
      </Card>

      {/* Main Command Center Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (7 cols): Needs Admin Attention + Disrupted Appointments + Requests Kanban */}
        <div className="lg:col-span-7 space-y-5">
          {/* 2. NEEDS ADMIN ATTENTION QUEUE */}
          <Card
            className={`p-4 space-y-3 text-xs transition-all ${
              criticalAttentionCount > 0
                ? 'border-2 border-emergency ring-2 ring-emergency/20'
                : unresolvedAttentionCount > 0
                ? 'border-2 border-warning'
                : 'border-care-border'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className={`w-5 h-5 ${criticalAttentionCount > 0 ? 'text-emergency' : unresolvedAttentionCount > 0 ? 'text-warning' : 'text-care'}`} />
                <h2 className="font-bold text-base text-strong">Needs Admin Attention</h2>
                <TagBadge tone={criticalAttentionCount > 0 ? 'emergency' : unresolvedAttentionCount > 0 ? 'warning' : 'care'} className="tabular-nums">
                  {unresolvedAttentionCount} Open
                </TagBadge>
              </div>
              <span className="text-[11px] text-muted">Auto-generated from live hospital, blood, assistance &amp; volunteer rules</span>
            </div>

            {attentionItems.length === 0 ? (
              <div className="p-5 rounded-xl bg-care-light border border-care-border flex items-center gap-3 text-care font-semibold">
                <CheckCircle2 className="w-5 h-5" />
                <span>All clear — no items currently need administrative escalation.</span>
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {attentionItems.map((item) => {
                  const isCrit = item.severity === 'critical';
                  const isHigh = item.severity === 'high';
                  const isResolved = item.status === 'resolved';
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                        isResolved
                          ? 'bg-surfaceSoft border-borderSoft opacity-60'
                          : isCrit
                          ? 'bg-emergency-light/60 border-emergency-border'
                          : isHigh
                          ? 'bg-warning-light/70 border-warning/40'
                          : 'bg-info-light/60 border-borderSoft'
                      }`}
                    >
                      <div className="space-y-0.5 flex-1 min-w-[200px]">
                        <div className="flex items-center gap-1.5">
                          {isCrit ? (
                            <AlertOctagon className="w-3.5 h-3.5 text-emergency shrink-0" />
                          ) : (
                            <AlertTriangle className={`w-3.5 h-3.5 ${isHigh ? 'text-warning' : 'text-info'} shrink-0`} />
                          )}
                          <span className="font-bold text-strong">{item.title}</span>
                          <TagBadge tone={isResolved ? 'care' : isCrit ? 'emergency' : isHigh ? 'warning' : 'info'}>
                            {isResolved ? 'Resolved' : item.severity}
                          </TagBadge>
                        </div>
                        <div className="text-[11px] text-body pl-5">{item.description}</div>
                      </div>

                      {!isResolved && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.status === 'open' && (
                            <Button size="sm" variant="secondary" onClick={() => acknowledgeAttention(item.id)}>
                              Acknowledge
                            </Button>
                          )}
                          {item.category === 'volunteer' && (
                            <Button size="sm" variant="care" onClick={() => assignNearestVolunteer(item.relatedId)}>
                              Assign Volunteer
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant={isCrit ? 'emergency' : 'info'}
                            onClick={() => {
                              if (item.category === 'doctor') setActiveRole('provider');
                              else if (item.category === 'blood') {
                                advanceBloodStatus(item.relatedId, 'Donor/Bank Contacted', 'Command Center broadcast dispatched to Pune compatible donors', 'Command Center');
                              } else if (item.category === 'assistance') {
                                advanceAssistanceStatus(item.relatedId, 'Provider Matched', 'Command Center assigned rapid unit', 'Command Center');
                              } else {
                                resolveAttention(item.id, item.title);
                              }
                            }}
                          >
                            {item.actionLabel}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => resolveAttention(item.id, item.title)}>
                            Resolve
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* 4. DISRUPTED APPOINTMENTS & MINI DONUT */}
          <Card className="p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base text-strong">Disrupted Appointments Tracker</h2>
                <p className="text-[11px] text-muted tabular-nums">
                  Affected: {affectedStats.total} · Resolved: {affectedStats.resolved} · Pending: {affectedStats.pending}
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="care" disabled={affectedStats.pending === 0} onClick={() => simulatePatientResponses(2)}>
                  Simulate Reschedules
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setActiveRole('provider')}>
                  Provider Desk
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-4 p-3 rounded-xl bg-surfaceSoft border border-borderSoft">
                <MiniDonut
                  pending={affectedStats.pending}
                  resolved={affectedStats.resolved - affectedStats.cancelled}
                  cancelled={affectedStats.cancelled}
                />
              </div>
              <div className="md:col-span-8 space-y-1.5 max-h-48 overflow-y-auto">
                {disruptedAppointments.length === 0 ? (
                  <div className="p-4 rounded-xl bg-care-light/40 border border-care-border text-care font-semibold">
                    0 disrupted appointments. Trigger Dr. Meera unavailability in Scenario Controls to test Phase 2 live.
                  </div>
                ) : (
                  disruptedAppointments.map((a) => (
                    <div
                      key={a.id}
                      className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                        a.status === 'Action Required'
                          ? 'bg-warning-light/40 border-warning/40'
                          : 'bg-care-light/30 border-care-border'
                      }`}
                    >
                      <div>
                        <span className="font-bold text-strong">{a.patientName}</span>
                        <span className="text-muted"> · {a.doctorName} ({a.slotTime})</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <TagBadge tone={a.status === 'Action Required' ? 'warning' : 'care'}>
                          {a.status === 'Action Required' ? 'Pending' : a.status}
                        </TagBadge>
                        {a.status === 'Action Required' && (
                          <Button size="sm" variant="secondary" onClick={() => escalateAppointment(a.id, 'Flagged by Command Center')}>
                            Escalate
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Card>

          {/* 5. REQUESTS KANBAN BOARD */}
          <Card className="p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base text-strong">Live Operations Requests Board</h2>
              <div className="inline-flex rounded-xl bg-surfaceSoft border border-borderSoft p-0.5">
                <button
                  type="button"
                  onClick={() => setKanbanTab('assistance')}
                  className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                    kanbanTab === 'assistance' ? 'bg-nav text-on-dark' : 'text-muted'
                  }`}
                >
                  Assistance ({state.assistanceRequests.length})
                </button>
                <button
                  type="button"
                  onClick={() => setKanbanTab('blood')}
                  className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                    kanbanTab === 'blood' ? 'bg-emergency text-on-dark' : 'text-muted'
                  }`}
                >
                  Blood ({state.bloodRequests.length})
                </button>
              </div>
            </div>

            {kanbanTab === 'assistance' ? (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    { col: 'New', statuses: ['Submitted', 'Declined'], next: 'Provider Matched' as const },
                    { col: 'Matched', statuses: ['Provider Matched', 'Accepted'], next: 'In Progress' as const },
                    { col: 'In Progress', statuses: ['In Progress'], next: 'Completed' as const },
                    { col: 'Completed', statuses: ['Completed'], next: null },
                  ] as const
                ).map((lane) => {
                  const cards = state.assistanceRequests.filter(
                    (r) => lane.statuses.includes(r.status as never) && (selectedArea === 'All' || r.area === selectedArea)
                  );
                  return (
                    <div key={lane.col} className="p-2.5 rounded-xl bg-surfaceSoft border border-borderSoft space-y-2">
                      <div className="font-bold text-strong flex justify-between">
                        <span>{lane.col}</span>
                        <span className="tabular-nums text-muted">{cards.length}</span>
                      </div>
                      {cards.map((r) => (
                        <div key={r.id} className="p-2.5 rounded-lg bg-surface border border-borderSoft space-y-1.5">
                          <div className="flex justify-between gap-1">
                            <span className="font-bold text-strong">{r.type.split('/')[0]}</span>
                            <TagBadge tone={r.urgency === 'Critical' ? 'emergency' : r.urgency === 'Urgent' ? 'warning' : 'neutral'}>
                              {r.urgency}
                            </TagBadge>
                          </div>
                          <div className="text-[11px] text-muted">{r.patientName} · {r.area}</div>
                          {lane.next && (
                            <Button
                              size="sm"
                              variant="secondary"
                              className="w-full"
                              onClick={() => advanceAssistanceStatus(r.id, lane.next!, `Command Center moved to ${lane.next}`, 'Command Center')}
                            >
                              Advance <ArrowRight className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    { col: 'New / Matching', statuses: ['Submitted', 'Matching'], next: 'Donor/Bank Contacted' as const },
                    { col: 'Contacted / Accepted', statuses: ['Donor/Bank Contacted', 'Accepted'], next: 'Dispatch in Progress' as const },
                    { col: 'Dispatch', statuses: ['Dispatch in Progress'], next: 'Fulfilled' as const },
                    { col: 'Fulfilled', statuses: ['Fulfilled'], next: null },
                  ] as const
                ).map((lane) => {
                  const cards = state.bloodRequests.filter(
                    (r) => lane.statuses.includes(r.status as never) && (selectedArea === 'All' || r.area === selectedArea)
                  );
                  return (
                    <div key={lane.col} className="p-2.5 rounded-xl bg-surfaceSoft border border-borderSoft space-y-2">
                      <div className="font-bold text-strong flex justify-between">
                        <span>{lane.col}</span>
                        <span className="tabular-nums text-muted">{cards.length}</span>
                      </div>
                      {cards.map((r) => (
                        <div key={r.id} className="p-2.5 rounded-lg bg-surface border border-borderSoft space-y-1.5">
                          <div className="flex justify-between gap-1">
                            <span className="font-bold text-emergency">{r.bloodGroup} · {r.component}</span>
                            <TagBadge tone={r.urgency === 'Critical' ? 'emergency' : 'info'}>{r.unitsNeeded}u</TagBadge>
                          </div>
                          <div className="text-[11px] text-muted">{r.hospitalOrArea}</div>
                          {lane.next && (
                            <Button
                              size="sm"
                              variant="secondary"
                              className="w-full"
                              onClick={() => advanceBloodStatus(r.id, lane.next!, `Command Center updated to ${lane.next}`, 'Command Center')}
                            >
                              Advance <ArrowRight className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT COLUMN (5 cols): City Heat Panel + Roster + Volunteers + Live Activity + Simulated SMS */}
        <div className="lg:col-span-5 space-y-5">
          {/* 7. PUNE AREA HEAT TILES */}
          <Card className="p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-strong flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-info" /> Pune City Area Load Map
              </h2>
              <span className="text-[11px] text-muted">Click area to filter panels</span>
            </div>
            <div className="grid grid-cols-3 gap-2 tabular-nums">
              {areaHeatStats.map((tile) => {
                const active = selectedArea === tile.area;
                const toneCls =
                  tile.disruptions > 0 || tile.load >= 4
                    ? 'bg-warning-light/60 border-warning/50'
                    : tile.load > 0
                    ? 'bg-info-light/60 border-borderSoft'
                    : 'bg-care-light/40 border-care-border';
                return (
                  <button
                    key={tile.area}
                    type="button"
                    onClick={() => setSelectedArea((cur) => (cur === tile.area ? 'All' : tile.area))}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${toneCls} ${
                      active ? 'ring-2 ring-nav' : ''
                    }`}
                  >
                    <div className="font-bold text-strong truncate">{tile.area}</div>
                    <div className="text-[10px] text-body mt-0.5">
                      {tile.disruptions} disr. · {tile.requests} req.
                    </div>
                    <div className="text-[10px] text-care font-semibold">{tile.vols} vol. free</div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* 3. HEALTHCARE PROFESSIONALS ROSTER (quick toggle) */}
          <Card className="p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base text-strong flex items-center gap-1.5">
                <Stethoscope className="w-4 h-4 text-care" /> Professionals Roster ({filteredDoctors.length})
              </h2>
              <select
                value={rosterStatusFilter}
                onChange={(e) => setRosterStatusFilter(e.target.value as typeof rosterStatusFilter)}
                className="px-2 py-1 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              >
                <option value="All">All Statuses</option>
                <option value="Available">Available</option>
                <option value="Busy">Busy</option>
                <option value="Unavailable">Unavailable</option>
              </select>
            </div>
            <input
              type="text"
              value={rosterSearch}
              onChange={(e) => setRosterSearch(e.target.value)}
              placeholder="Filter doctor, hospital, specialty..."
              className="w-full px-3 py-1.5 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
            />
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {filteredDoctors.slice(0, 15).map((d) => {
                const booked = state.appointments.filter((a) => a.doctorId === d.id && a.status === 'Confirmed').length;
                const isUnavail = d.availabilityStatus === 'Unavailable';
                return (
                  <div key={d.id} className="p-2.5 rounded-xl bg-surfaceSoft border border-borderSoft flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-strong truncate">{d.name}</div>
                      <div className="text-[11px] text-muted truncate">{d.specialty} · {d.hospitalName}</div>
                      <div className="w-28 h-1.5 rounded-full bg-pageAlt mt-1 overflow-hidden">
                        <div className="h-full bg-info" style={{ width: `${Math.min(100, booked * 12)}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <TagBadge tone={isUnavail ? 'warning' : 'care'}>{d.availabilityStatus}</TagBadge>
                      {isUnavail ? (
                        <Button size="sm" variant="care" onClick={() => markDoctorAvailable(d.id)}>
                          Restore
                        </Button>
                      ) : (
                        <Button size="sm" variant="secondary" onClick={() => setUnavailDialogDoc(d)}>
                          Unavail
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* 6. VOLUNTEERS COVERAGE & ASSIGNMENTS */}
          <Card className="p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-strong flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-info" /> Volunteers &amp; Task Dispatch
              </h2>
              <span className="text-[11px] text-muted tabular-nums">
                {availableVolunteers.length} Free · {state.volunteers.filter((v) => v.availability === 'Busy').length} Busy
              </span>
            </div>
            {unassignedTasks.length > 0 && (
              <div className="space-y-1.5">
                {unassignedTasks.map((t) => (
                  <div key={t.id} className="p-2.5 rounded-xl bg-warning-light/60 border border-warning/40 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-strong">{t.category} ({t.area})</div>
                      <div className="text-[11px] text-muted">
                        Nearest free: {availableVolunteers[0]?.name} (~{availableVolunteers[0] ? estimateAreaDistanceKm(availableVolunteers[0].area, t.area) : '?'} km)
                      </div>
                    </div>
                    <Button size="sm" variant="care" onClick={() => assignNearestVolunteer(t.id)}>
                      Assign Nearest
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* 8. LIVE ACTIVITY FEED & SIMULATED SMS LOG */}
          <Card className="p-4 space-y-3 text-xs">
            <h2 className="font-bold text-base text-strong flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-care" /> Live Operations Feed
            </h2>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {state.activityLog.slice(0, 14).map((ev) => (
                <div key={ev.id} className="p-2 rounded-lg bg-surfaceSoft border border-borderSoft flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-strong">{ev.actor}: </span>
                    <span className="text-body">{ev.summary}</span>
                  </div>
                  <span className="text-[10px] font-mono text-muted shrink-0">
                    {new Date(ev.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-borderSoft space-y-1.5">
              <div className="font-bold text-strong flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-info" /> Simulated SMS / WhatsApp Log ({state.messagesLog.length})
              </div>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {state.messagesLog.slice(0, 5).map((m) => (
                  <div key={m.id} className="p-2 rounded-lg bg-info-light/40 border border-borderSoft text-[11px]">
                    <span className="font-bold text-info">[{m.channel} → {m.recipient}] </span>
                    <span className="text-strong">{m.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>

      {unavailDialogDoc && (
        <MarkUnavailableDialog
          doctor={unavailDialogDoc}
          onClose={() => setUnavailDialogDoc(null)}
        />
      )}
    </div>
  );
}
