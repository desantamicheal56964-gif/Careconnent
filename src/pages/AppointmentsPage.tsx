import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  PhoneOff,
  QrCode,
  RefreshCw,
  Video,
  VideoOff,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useOperations } from '../context/OperationsContext';
import { SAMPLE_PERSONAS } from '../data/sampleOperations';
import type { OpsAppointment } from '../types';
import { Button, Card, Modal, TagBadge } from '../components/ui/Primitives';
import { TravelPlanner } from '../components/travel/TravelPlanner';
import { RescheduleModal } from '../components/ops/RescheduleModal';
import { computeLeaveByTime, estimateQuickFastestRoadMinutes } from '../services/travel';

type AppointmentsTab = 'upcoming' | 'needs-action' | 'past';

function statusTone(status: OpsAppointment['status']): 'care' | 'warning' | 'emergency' | 'info' | 'neutral' {
  switch (status) {
    case 'Confirmed':
    case 'Completed':
      return 'care';
    case 'Action Required':
    case 'Pending':
      return 'warning';
    case 'Cancelled':
      return 'emergency';
    case 'Rescheduled':
    default:
      return 'neutral';
  }
}

function AppointmentLifecycleStepper({ appt }: { appt: OpsAppointment }) {
  const isDisrupted =
    appt.status === 'Action Required' ||
    appt.status === 'Rescheduled' ||
    Boolean(appt.disruptedAt);

  const steps = isDisrupted
    ? ['Confirmed', 'Action Required', appt.status === 'Cancelled' ? 'Cancelled' : 'Rescheduled']
    : appt.status === 'Cancelled'
    ? ['Confirmed', 'Cancelled']
    : ['Pending', 'Confirmed', 'Completed'];

  const activeIndex = steps.indexOf(appt.status);

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      {steps.map((stepName, i) => {
        const passed = activeIndex >= i;
        const isCurrent = stepName === appt.status;
        const colorCls =
          stepName === 'Action Required' && isCurrent
            ? 'text-warning font-bold'
            : stepName === 'Cancelled' && isCurrent
            ? 'text-emergency font-bold'
            : isCurrent
            ? 'text-care font-bold'
            : passed
            ? 'text-strong font-medium'
            : 'text-muted';
        return (
          <div key={stepName} className="inline-flex items-center gap-1.5">
            {i > 0 && <ArrowRight className="w-3 h-3 text-muted" />}
            <span className={colorCls}>{stepName}</span>
          </div>
        );
      })}
    </div>
  );
}

export function AppointmentsPage({ compact = false }: { compact?: boolean }) {
  const { hospitals, userLocation, navigate } = useApp();
  const { state, cancelAppointment } = useOperations();

  const [scope, setScope] = useState<'aarav' | 'all'>('aarav');
  const [tab, setTab] = useState<AppointmentsTab>('upcoming');
  const [qrAppt, setQrAppt] = useState<OpsAppointment | null>(null);
  const [teleAppt, setTeleAppt] = useState<OpsAppointment | null>(null);
  const [rescheduleAppt, setRescheduleAppt] = useState<OpsAppointment | null>(null);
  const [cancelConfirmAppt, setCancelConfirmAppt] = useState<OpsAppointment | null>(null);
  const [travelApptId, setTravelApptId] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  const scopedAppointments = useMemo(() => {
    if (scope === 'aarav') {
      return state.appointments.filter(
        (a) => a.patientId === SAMPLE_PERSONAS.patient.id || a.patientName === SAMPLE_PERSONAS.patient.name
      );
    }
    return state.appointments;
  }, [state.appointments, scope]);

  const upcoming = useMemo(
    () => scopedAppointments.filter((a) => a.status === 'Confirmed' || a.status === 'Pending'),
    [scopedAppointments]
  );
  const needsAction = useMemo(
    () => scopedAppointments.filter((a) => a.status === 'Action Required'),
    [scopedAppointments]
  );
  const pastClosed = useMemo(
    () =>
      scopedAppointments.filter(
        (a) => a.status === 'Rescheduled' || a.status === 'Completed' || a.status === 'Cancelled'
      ),
    [scopedAppointments]
  );

  // Switch automatically to Needs Action highlight banner if disruptions exist
  const displayed =
    tab === 'upcoming' ? upcoming : tab === 'needs-action' ? needsAction : pastClosed;

  return (
    <div className={`${compact ? 'p-4' : 'max-w-6xl mx-auto px-4 sm:px-6 py-7'} space-y-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`${compact ? 'text-lg' : 'text-2xl'} font-bold text-strong tracking-tight`}>
            My Appointments, Beds &amp; Action Queue
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Sample Persona: <strong>{SAMPLE_PERSONAS.patient.name}</strong> ({SAMPLE_PERSONAS.patient.area}) · Live shared state
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-surfaceSoft border border-borderSoft p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setScope('aarav')}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                scope === 'aarav' ? 'bg-nav text-on-dark' : 'text-muted hover:text-strong'
              }`}
            >
              {SAMPLE_PERSONAS.patient.name}
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                scope === 'all' ? 'bg-nav text-on-dark' : 'text-muted hover:text-strong'
              }`}
            >
              All ({state.appointments.length})
            </button>
          </div>
          {!compact && (
            <Button size="sm" variant="care" onClick={() => navigate('providers')}>
              Book Doctor / Slot
            </Button>
          )}
        </div>
      </div>

      {/* Prominent Amber Action Needed Banner */}
      {needsAction.length > 0 && (
        <div className="p-4 rounded-2xl bg-warning-light border-2 border-warning flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="font-bold text-sm text-warning flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Action Needed: {needsAction.length} disrupted appointment{needsAction.length > 1 ? 's' : ''}
            </div>
            <p className="text-xs text-strong">
              {needsAction[0].doctorName} ({needsAction[0].hospitalName}) is unavailable on {needsAction[0].date}. Pick another doctor or time slot — your old booking will be closed automatically.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="warning" onClick={() => setRescheduleAppt(needsAction[0])}>
              <RefreshCw className="w-3.5 h-3.5" /> Choose Alternative
            </Button>
          </div>
        </div>
      )}

      {/* Tabs: Upcoming | Needs Action | Past/Closed */}
      <div className="flex flex-wrap items-center gap-2 border-b border-borderSoft pb-2">
        <button
          type="button"
          onClick={() => setTab('upcoming')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'upcoming'
              ? 'bg-care text-on-dark'
              : 'bg-surfaceSoft text-strong border border-borderSoft hover:bg-pageAlt'
          }`}
        >
          Upcoming ({upcoming.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('needs-action')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'needs-action'
              ? 'bg-warning text-on-dark'
              : needsAction.length > 0
              ? 'bg-warning-light text-warning border border-warning/40 font-bold'
              : 'bg-surfaceSoft text-strong border border-borderSoft'
          }`}
        >
          Needs Action ({needsAction.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('past')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'past'
              ? 'bg-nav text-on-dark'
              : 'bg-surfaceSoft text-strong border border-borderSoft hover:bg-pageAlt'
          }`}
        >
          Past / Closed ({pastClosed.length})
        </button>
      </div>

      {/* Appointments List */}
      {displayed.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <div className="text-base font-bold text-strong">
            {tab === 'needs-action'
              ? 'No appointments need action right now'
              : tab === 'past'
              ? 'No closed or past appointments in this view'
              : 'No upcoming visits'}
          </div>
          <p className="text-xs text-muted max-w-md mx-auto">
            {tab === 'needs-action'
              ? 'If a hospital desk marks a doctor unavailable, affected bookings immediately show up here with 3 reschedule options.'
              : 'Browse doctors and reserve a consultation slot or hospital bed.'}
          </p>
          {!compact && (
            <Button size="sm" variant="care" onClick={() => navigate('providers')}>
              Search Doctors &amp; Slots
            </Button>
          )}
        </Card>
      ) : (
        <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-4`}>
          {displayed.map((appt) => {
            const isBed = appt.bookingKind === 'bed';
            const isNeedsAction = appt.status === 'Action Required';
            const isClosed = appt.status === 'Rescheduled' || appt.status === 'Cancelled' || appt.status === 'Completed';
            const flashed = state.flashAppointmentIds.includes(appt.id);
            const matchedHospital = hospitals.find((h) => h.id === appt.hospitalId);
            const estRoadMin = matchedHospital
              ? estimateQuickFastestRoadMinutes(userLocation, matchedHospital)
              : null;
            const leaveBy = estRoadMin != null ? computeLeaveByTime(appt.slotTime, estRoadMin, 15) : null;
            const showTravel = travelApptId === appt.id;

            return (
              <Card
                key={appt.id}
                highlighted={!isClosed && !isNeedsAction}
                className={`p-5 space-y-3 transition-all ${
                  isNeedsAction ? 'border-warning bg-warning-light/25' : ''
                } ${flashed ? 'ring-2 ring-care' : ''} ${isClosed ? 'opacity-90' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-muted">
                      #{appt.id} · Patient: <strong className="text-strong">{appt.patientName}</strong>
                    </div>
                    <h3 className="font-bold text-base text-strong mt-0.5">{appt.hospitalName}</h3>
                    <p className="text-xs text-info font-semibold">
                      {appt.doctorName} · {appt.bedType || appt.doctorSpecialty}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <TagBadge tone={statusTone(appt.status)}>{appt.status}</TagBadge>
                    {appt.rescheduledFromId && (
                      <span className="text-[10px] font-semibold text-care">
                        Rescheduled from #{appt.rescheduledFromId}
                      </span>
                    )}
                    {appt.replacedById && (
                      <span className="text-[10px] font-semibold text-info">
                        Replaced by #{appt.replacedById} (Closed)
                      </span>
                    )}
                  </div>
                </div>

                {/* Lifecycle Stepper */}
                <div className="py-2 border-y border-borderSoft">
                  <AppointmentLifecycleStepper appt={appt} />
                </div>

                {appt.disruptionReason && isNeedsAction && (
                  <div className="p-2.5 rounded-xl bg-warning-light border border-warning/40 text-xs text-warning font-semibold">
                    Doctor unavailable ({appt.disruptionReason}) — Please pick a new doctor or time.
                  </div>
                )}

                <div className="flex flex-wrap gap-3 text-xs text-body tabular-nums">
                  <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-info" /> {appt.date}</span>
                  <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-info" /> {appt.slotTime}</span>
                  <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-info" /> ₹{appt.fee}</span>
                  {appt.seatLabel && (
                    <span className="font-semibold text-strong">
                      {isBed ? `Bed ${appt.seatLabel}` : `Seat ${appt.seatLabel}`}
                    </span>
                  )}
                  {leaveBy && !isClosed && !isNeedsAction && (
                    <span className="font-semibold text-care">Leave by {leaveBy.hhmm24}</span>
                  )}
                </div>

                {/* Actions */}
                {isNeedsAction ? (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-borderSoft">
                    <Button size="sm" variant="warning" onClick={() => setRescheduleAppt(appt)}>
                      <RefreshCw className="w-3.5 h-3.5" /> Choose Alternative (3 Options)
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setCancelConfirmAppt(appt)}>
                      <XCircle className="w-3.5 h-3.5 text-emergency" /> Cancel Instead
                    </Button>
                  </div>
                ) : !isClosed ? (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-borderSoft">
                    <Button size="sm" variant={isBed ? 'info' : 'care'} onClick={() => setQrAppt(appt)}>
                      <QrCode className="w-3.5 h-3.5" /> {isBed ? 'Admission QR' : 'Check-In QR'}
                    </Button>
                    {matchedHospital && !compact && (
                      <Button
                        size="sm"
                        variant={showTravel ? 'info' : 'secondary'}
                        onClick={() => setTravelApptId(showTravel ? null : appt.id)}
                      >
                        <Navigation className="w-3.5 h-3.5" /> {showTravel ? 'Hide Route' : 'How to reach'}
                      </Button>
                    )}
                    {appt.teleconsult && (
                      <Button size="sm" variant="info" onClick={() => setTeleAppt(appt)}>
                        <Video className="w-3.5 h-3.5" /> Video Call
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => setRescheduleAppt(appt)}>
                      <RefreshCw className="w-3.5 h-3.5" /> Reschedule
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setCancelConfirmAppt(appt)}>
                      <XCircle className="w-3.5 h-3.5 text-emergency" /> Cancel
                    </Button>
                  </div>
                ) : (
                  <div className="text-[11px] text-muted pt-1">
                    {appt.timeline[appt.timeline.length - 1]?.note || 'Closed booking record'}
                  </div>
                )}

                {showTravel && matchedHospital && (
                  <div className="pt-2">
                    <TravelPlanner hospital={matchedHospital} appointmentTime={appt.slotTime} compact />
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleAppt && (
        <RescheduleModal
          appointment={rescheduleAppt}
          onClose={() => setRescheduleAppt(null)}
        />
      )}

      {/* Cancel Confirm Modal */}
      {cancelConfirmAppt && (
        <Modal
          open
          onClose={() => setCancelConfirmAppt(null)}
          title="Cancel Appointment?"
          subtitle={`#${cancelConfirmAppt.id} with ${cancelConfirmAppt.doctorName}`}
        >
          <div className="space-y-4 text-xs">
            <p className="text-body">
              Are you sure you want to cancel your <strong>{cancelConfirmAppt.date} {cancelConfirmAppt.slotTime}</strong> booking at <strong>{cancelConfirmAppt.hospitalName}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCancelConfirmAppt(null)}>Keep Booking</Button>
              <Button
                variant="emergency"
                onClick={() => {
                  cancelAppointment(cancelConfirmAppt.id, 'patient');
                  setCancelConfirmAppt(null);
                }}
              >
                Yes, Cancel Appointment
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* QR Check-in Modal */}
      {qrAppt && (
        <Modal
          open
          onClose={() => setQrAppt(null)}
          title={qrAppt.bookingKind === 'bed' ? 'Bed Admission QR Pass' : 'Reception Check-In QR Code'}
        >
          <div className="flex flex-col items-center text-center space-y-3 p-2">
            <QRCodeSVG
              value={JSON.stringify({
                id: qrAppt.id,
                kind: qrAppt.bookingKind || 'opd',
                token: qrAppt.tokenNumber,
                seatOrBed: qrAppt.seatLabel,
              })}
              size={180}
            />
            <div className="font-bold text-strong text-base">{qrAppt.hospitalName}</div>
            <div className="text-xs text-body">
              {qrAppt.doctorName} · {qrAppt.date} at {qrAppt.slotTime} · Token #{qrAppt.tokenNumber}
            </div>
            <TagBadge tone="care">Booking #{qrAppt.id} · {qrAppt.status}</TagBadge>
          </div>
        </Modal>
      )}

      {/* Teleconsult Modal */}
      {teleAppt && (
        <Modal
          open
          onClose={() => setTeleAppt(null)}
          title={`Video Visit — ${teleAppt.doctorName}`}
          subtitle="Video consultation preview"
        >
          <div className="space-y-4">
            <div className="h-64 rounded-2xl bg-nav text-on-dark flex flex-col items-center justify-center gap-2 relative overflow-hidden">
              <div className="w-16 h-16 rounded-full bg-care flex items-center justify-center text-xl font-bold">
                {teleAppt.doctorName.split(' ').slice(1).map((x) => x[0]).join('')}
              </div>
              <div className="font-bold text-sm">{teleAppt.doctorName} ({teleAppt.doctorSpecialty})</div>
              <div className="text-xs text-nav-muted">Video room ready · {camOn ? 'Camera ON' : 'Camera OFF'}</div>
            </div>
            <div className="flex items-center justify-center gap-3">
              <Button size="sm" variant="secondary" onClick={() => setMicOn((v) => !v)}>
                {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4 text-emergency" />}
                <span>{micOn ? 'Mute' : 'Unmute'}</span>
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setCamOn((v) => !v)}>
                {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4 text-emergency" />}
                <span>{camOn ? 'Stop Video' : 'Start Video'}</span>
              </Button>
              <Button size="sm" variant="emergency" onClick={() => setTeleAppt(null)}>
                <PhoneOff className="w-4 h-4" /> End Call
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
