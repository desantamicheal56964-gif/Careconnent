import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarX2,
  CheckCircle2,
  Droplets,
  Search,
  Sparkles,
  Stethoscope,
  Truck,
  Undo2,
  Users,
} from 'lucide-react';
import { useOperations } from '../context/OperationsContext';
import { SAMPLE_PERSONAS, SEED_HOSPITAL_ANCHORS } from '../data/sampleOperations';
import type { OpsDoctor } from '../types';
import { Button, Card, TagBadge } from '../components/ui/Primitives';
import { MarkUnavailableDialog } from '../components/ops/MarkUnavailableDialog';

export function ProviderPortalPage({ compact = false }: { compact?: boolean }) {
  const {
    state,
    affectedStats,
    markDoctorAvailable,
    bulkNotifyPendingDisrupted,
    escalateAppointment,
    simulatePatientResponses,
    completeAppointment,
    advanceBloodStatus,
    advanceAssistanceStatus,
    setActiveRole,
  } = useOperations();

  const [hospitalFilter, setHospitalFilter] = useState<string>(SAMPLE_PERSONAS.provider.hospitalId);
  const [providerTab, setProviderTab] = useState<'roster' | 'affected' | 'schedule' | 'requests'>('roster');
  const [docSearch, setDocSearch] = useState('');
  const [apptSearch, setApptSearch] = useState('');
  const [apptStatusFilter, setApptStatusFilter] = useState<string>('All');
  const [unavailTargetDoc, setUnavailTargetDoc] = useState<OpsDoctor | null>(null);

  const visibleDoctors = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return state.doctors.filter((d) => {
      if (hospitalFilter !== 'All' && d.hospitalId !== hospitalFilter) return false;
      if (q && !`${d.name} ${d.specialty}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.doctors, hospitalFilter, docSearch]);

  const affectedList = useMemo(() => {
    const rank = { 'Critical Follow-up': 0, Urgent: 1, Routine: 2 };
    return state.appointments
      .filter((a) => a.status === 'Action Required' || Boolean(a.disruptedAt))
      .sort((a, b) => {
        const aOpen = a.status === 'Action Required' ? 0 : 1;
        const bOpen = b.status === 'Action Required' ? 0 : 1;
        return aOpen - bOpen || rank[a.urgencyTag] - rank[b.urgencyTag];
      });
  }, [state.appointments]);

  const scheduleAppointments = useMemo(() => {
    const q = apptSearch.trim().toLowerCase();
    return state.appointments.filter((a) => {
      if (hospitalFilter !== 'All' && a.hospitalId !== hospitalFilter) return false;
      if (apptStatusFilter !== 'All' && a.status !== apptStatusFilter) return false;
      if (q && !`${a.patientName} ${a.doctorName} ${a.id}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.appointments, hospitalFilter, apptStatusFilter, apptSearch]);

  return (
    <div className={`${compact ? 'p-4' : 'max-w-7xl mx-auto px-4 sm:px-6 py-6'} space-y-5`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className={`${compact ? 'text-lg' : 'text-2xl'} font-bold text-strong tracking-tight`}>
              Provider &amp; Hospital Desk Portal
            </h1>
            <TagBadge tone="neutral">Sample data / Simulated action</TagBadge>
          </div>
          <p className="text-xs text-muted mt-0.5">
            Active Persona: <strong>{SAMPLE_PERSONAS.provider.name}</strong> · Manage doctors, disruptions, appointments &amp; incoming requests
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select Hospital Desk"
            value={hospitalFilter}
            onChange={(e) => setHospitalFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-surface border border-borderSoft text-xs font-semibold text-strong"
          >
            <option value="All">All 8 Pune Hospitals</option>
            {SEED_HOSPITAL_ANCHORS.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>
          {!compact && (
            <Button size="sm" variant="navy" onClick={() => setActiveRole('admin')}>
              Open Command Center
            </Button>
          )}
        </div>
      </div>

      {/* Live Affected Banner whenever disruptions exist */}
      {affectedStats.total > 0 && (
        <div
          className={`p-4 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 ${
            affectedStats.pending > 0
              ? 'bg-warning-light border-warning'
              : 'bg-care-light border-care-border'
          }`}
        >
          <div className="space-y-0.5">
            <div className="font-bold text-sm text-strong flex items-center gap-2">
              <AlertTriangle className={`w-4 h-4 ${affectedStats.pending > 0 ? 'text-warning' : 'text-care'}`} />
              <span className="tabular-nums">
                Affected: {affectedStats.total} | Resolved: {affectedStats.resolved} | Pending: {affectedStats.pending}
              </span>
            </div>
            <div className="text-xs text-body">
              {affectedStats.pending > 0
                ? 'Doctor unavailability impacted confirmed appointments. Patients received in-app & simulated WhatsApp alerts.'
                : 'All affected appointments have been resolved.'}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="warning" onClick={() => setProviderTab('affected')}>
              View Affected List ({affectedStats.total})
            </Button>
            {affectedStats.pending > 0 && (
              <Button size="sm" variant="care" onClick={() => simulatePatientResponses(2)}>
                <Sparkles className="w-3.5 h-3.5" /> Simulate Patient Responses
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Provider Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-borderSoft pb-2">
        {[
          { id: 'roster', label: `Doctors Roster (${visibleDoctors.length})`, icon: <Stethoscope className="w-3.5 h-3.5" /> },
          { id: 'affected', label: `Affected Appointments (${affectedStats.pending} pending)`, icon: <AlertTriangle className="w-3.5 h-3.5" /> },
          { id: 'schedule', label: `All Appointments (${scheduleAppointments.length})`, icon: <Users className="w-3.5 h-3.5" /> },
          { id: 'requests', label: `Blood & Assistance Desk (${state.bloodRequests.length + state.assistanceRequests.length})`, icon: <Truck className="w-3.5 h-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setProviderTab(t.id as typeof providerTab)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              providerTab === t.id
                ? 'bg-nav text-on-dark'
                : 'bg-surfaceSoft text-strong border border-borderSoft hover:bg-pageAlt'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Doctors Roster */}
      {providerTab === 'roster' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full sm:w-80">
              <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder="Search doctor name or specialty..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-surface border border-borderSoft text-xs text-strong"
              />
            </div>
            <div className="text-xs text-muted">
              Tip: Click <strong>Mark Unavailable</strong> on <strong>Dr. Meera Deshpande</strong> for Tomorrow to trigger the 8-appointment disruption demo.
            </div>
          </div>

          <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2 lg:grid-cols-3'} gap-3.5`}>
            {visibleDoctors.map((doc) => {
              const bookedCount = state.appointments.filter(
                (a) => a.doctorId === doc.id && (a.status === 'Confirmed' || a.status === 'Action Required')
              ).length;
              const isUnavail = doc.availabilityStatus === 'Unavailable';
              return (
                <Card
                  key={doc.id}
                  highlighted={doc.id === 'doc_meera_deshpande' && !isUnavail}
                  className={`p-4 space-y-3 text-xs ${isUnavail ? 'border-warning bg-warning-light/20' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-nav text-on-dark font-bold flex items-center justify-center shrink-0">
                        {doc.initials}
                      </div>
                      <div>
                        <div className="font-bold text-sm text-strong">{doc.name}</div>
                        <div className="text-info font-semibold">{doc.specialty}</div>
                        <div className="text-[11px] text-muted">{doc.hospitalName}</div>
                      </div>
                    </div>
                    <TagBadge tone={isUnavail ? 'warning' : doc.availabilityStatus === 'Busy' ? 'info' : 'care'}>
                      {doc.availabilityStatus}
                    </TagBadge>
                  </div>

                  <div className="flex items-center justify-between py-2 border-y border-borderSoft tabular-nums">
                    <span>Active Booked Visits: <strong className="text-strong">{bookedCount}</strong></span>
                    <span>Fee: <strong className="text-strong">₹{doc.consultationFee}</strong></span>
                  </div>

                  {isUnavail && doc.unavailableRanges[0] && (
                    <div className="p-2 rounded-lg bg-warning-light text-warning font-semibold text-[11px]">
                      {doc.unavailableRanges[0].windowLabel} · {doc.unavailableRanges[0].reason}
                    </div>
                  )}

                  <div className="flex gap-2">
                    {isUnavail ? (
                      <Button size="sm" variant="care" className="w-full" onClick={() => markDoctorAvailable(doc.id)}>
                        <Undo2 className="w-3.5 h-3.5" /> Undo / Mark Available Again
                      </Button>
                    ) : (
                      <Button size="sm" variant="warning" className="w-full" onClick={() => setUnavailTargetDoc(doc)}>
                        <CalendarX2 className="w-3.5 h-3.5" /> Mark Unavailable
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Affected Appointments Table */}
      {providerTab === 'affected' && (
        <Card className="p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="font-bold text-base text-strong">Affected Appointments Resolution Queue</h2>
              <TagBadge tone={affectedStats.pending > 0 ? 'warning' : 'care'} className="tabular-nums">
                Affected: {affectedStats.total} · Resolved: {affectedStats.resolved} · Pending: {affectedStats.pending}
              </TagBadge>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" disabled={affectedStats.pending === 0} onClick={bulkNotifyPendingDisrupted}>
                <Bell className="w-3.5 h-3.5" /> Notify All Pending
              </Button>
              <Button size="sm" variant="care" disabled={affectedStats.pending === 0} onClick={() => simulatePatientResponses(2)}>
                <Sparkles className="w-3.5 h-3.5" /> Auto-Suggest / Simulate Responses
              </Button>
            </div>
          </div>

          {affectedList.length === 0 ? (
            <div className="p-6 text-center text-muted">
              No disrupted appointments right now. Mark a doctor unavailable on the Doctors Roster to see live exception handling.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-borderSoft text-muted">
                    <th className="py-2 pr-3">Patient</th>
                    <th className="py-2 pr-3">Original Slot</th>
                    <th className="py-2 pr-3">Doctor</th>
                    <th className="py-2 pr-3">Priority</th>
                    <th className="py-2 pr-3">Notified</th>
                    <th className="py-2 pr-3">Resolution</th>
                    <th className="py-2">Desk Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borderSoft tabular-nums">
                  {affectedList.map((a) => {
                    const isPending = a.status === 'Action Required';
                    const flashed = state.flashAppointmentIds.includes(a.id);
                    return (
                      <tr key={a.id} className={flashed ? 'bg-care-light/40' : ''}>
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-strong">{a.patientName}</div>
                          <div className="text-[11px] text-muted">{a.reason}</div>
                        </td>
                        <td className="py-2.5 pr-3">{a.date} · {a.slotTime}</td>
                        <td className="py-2.5 pr-3">{a.doctorName}</td>
                        <td className="py-2.5 pr-3">
                          <TagBadge tone={a.urgencyTag === 'Critical Follow-up' ? 'emergency' : a.urgencyTag === 'Urgent' ? 'warning' : 'neutral'}>
                            {a.urgencyTag}
                          </TagBadge>
                        </td>
                        <td className="py-2.5 pr-3">{a.notified ? 'Yes (SMS)' : 'No'}</td>
                        <td className="py-2.5 pr-3">
                          <TagBadge tone={isPending ? 'warning' : a.status === 'Rescheduled' ? 'care' : 'neutral'}>
                            {isPending ? 'Pending' : a.status}
                          </TagBadge>
                        </td>
                        <td className="py-2.5">
                          {isPending && (
                            <Button
                              size="sm"
                              variant={a.escalated ? 'secondary' : 'warning'}
                              disabled={Boolean(a.escalated)}
                              onClick={() => escalateAppointment(a.id, 'Escalated from Provider Desk')}
                            >
                              {a.escalated ? 'Escalated' : 'Escalate'}
                            </Button>
                          )}
                          {a.replacedById && <span className="text-care font-semibold">#{a.replacedById}</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: Full Appointments Schedule */}
      {providerTab === 'schedule' && (
        <Card className="p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={apptSearch}
              onChange={(e) => setApptSearch(e.target.value)}
              placeholder="Search patient, doctor, or booking ID..."
              className="w-full sm:w-72 px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            />
            <select
              value={apptStatusFilter}
              onChange={(e) => setApptStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            >
              <option value="All">All Statuses</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Action Required">Action Required</option>
              <option value="Rescheduled">Rescheduled (Closed)</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-borderSoft text-muted">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Patient</th>
                  <th className="py-2 pr-3">Doctor</th>
                  <th className="py-2 pr-3">Date &amp; Slot</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderSoft tabular-nums">
                {scheduleAppointments.slice(0, 35).map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3 font-mono text-[11px]">{a.id}</td>
                    <td className="py-2 pr-3 font-semibold text-strong">{a.patientName}</td>
                    <td className="py-2 pr-3">{a.doctorName}</td>
                    <td className="py-2 pr-3">{a.date} · {a.slotTime}</td>
                    <td className="py-2 pr-3">
                      <TagBadge tone={a.status === 'Confirmed' || a.status === 'Completed' ? 'care' : a.status === 'Action Required' ? 'warning' : 'neutral'}>
                        {a.status}
                      </TagBadge>
                    </td>
                    <td className="py-2">
                      {a.status === 'Confirmed' && (
                        <Button size="sm" variant="secondary" onClick={() => completeAppointment(a.id)}>
                          <CheckCircle2 className="w-3 h-3 text-care" /> Mark Done
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 4: Incoming Blood & Assistance Requests Desk */}
      {providerTab === 'requests' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <Card className="p-4 space-y-3">
            <h3 className="font-bold text-sm text-strong flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-emergency" /> Blood Requests &amp; Donor Mini-View
            </h3>
            <div className="space-y-2.5">
              {state.bloodRequests.map((br) => (
                <div key={br.id} className="p-3 rounded-xl bg-surfaceSoft border border-borderSoft space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-strong">{br.bloodGroup} · {br.component} ({br.unitsNeeded}u) — {br.patientName}</div>
                    <TagBadge tone={br.urgency === 'Critical' ? 'emergency' : br.status === 'Fulfilled' ? 'care' : 'info'}>{br.status}</TagBadge>
                  </div>
                  <div className="text-muted">{br.hospitalOrArea} · Needed {br.neededBy}</div>
                  {br.selectedMatchName && <div className="text-info font-semibold">Match: {br.selectedMatchName}</div>}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {br.status !== 'Accepted' && br.status !== 'Fulfilled' && (
                      <Button size="sm" variant="info" onClick={() => advanceBloodStatus(br.id, 'Accepted', 'Donor/Bank confirmed availability', 'Donor / Bank Desk')}>
                        Simulate Donor Accepts
                      </Button>
                    )}
                    {br.status === 'Accepted' && (
                      <Button size="sm" variant="care" onClick={() => advanceBloodStatus(br.id, 'Dispatch in Progress', 'Units dispatched via cold-chain courier')}>
                        Start Dispatch
                      </Button>
                    )}
                    {br.status === 'Dispatch in Progress' && (
                      <Button size="sm" variant="care" onClick={() => advanceBloodStatus(br.id, 'Fulfilled', 'Blood units handed over to hospital lab')}>
                        Mark Fulfilled
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <h3 className="font-bold text-sm text-strong flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-info" /> Incoming Medical Assistance Requests
            </h3>
            <div className="space-y-2.5">
              {state.assistanceRequests.map((ar) => (
                <div key={ar.id} className="p-3 rounded-xl bg-surfaceSoft border border-borderSoft space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-strong">{ar.type} — {ar.patientName}</div>
                    <TagBadge tone={ar.status === 'Completed' ? 'care' : ar.status === 'Declined' ? 'warning' : 'info'}>{ar.status}</TagBadge>
                  </div>
                  <div className="text-muted">{ar.area} · {ar.urgency} · {ar.description}</div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(ar.status === 'Submitted' || ar.status === 'Provider Matched' || ar.status === 'Declined') && (
                      <>
                        <Button size="sm" variant="care" onClick={() => advanceAssistanceStatus(ar.id, 'Accepted', 'Provider crew accepted request', 'Ruby Hall / Desk')}>
                          Accept
                        </Button>
                        <Button size="sm" variant="warning" onClick={() => advanceAssistanceStatus(ar.id, 'Declined', 'Original unit busy — re-matching', 'Service Desk')}>
                          Decline &amp; Re-match
                        </Button>
                      </>
                    )}
                    {ar.status === 'Accepted' && (
                      <Button size="sm" variant="info" onClick={() => advanceAssistanceStatus(ar.id, 'In Progress', 'Crew en route to patient area')}>
                        Mark In Progress
                      </Button>
                    )}
                    {ar.status === 'In Progress' && (
                      <Button size="sm" variant="care" onClick={() => advanceAssistanceStatus(ar.id, 'Completed', 'Assistance delivered successfully')}>
                        Complete
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {unavailTargetDoc && (
        <MarkUnavailableDialog
          doctor={unavailTargetDoc}
          onClose={() => setUnavailTargetDoc(null)}
        />
      )}
    </div>
  );
}
