import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { AlertTriangle, ArrowRight, Calendar, CheckCircle2, Clock, MapPin, ShieldAlert, XCircle } from 'lucide-react';
import { useOperations } from '../../context/OperationsContext';
import { getNext7Days, getSlotsForDoctorAndDate } from '../../data/doctors';
import { getSuggestedRescheduleAlternatives } from '../../lib/matching';
import type { OpsAppointment, OpsDoctor } from '../../types';
import { Button, Modal, TagBadge } from '../ui/Primitives';

interface SelectedAlt {
  doctor: OpsDoctor;
  date: string;
  dateLabel: string;
  slotId: string;
  slotTime: string;
  period: 'Morning' | 'Afternoon' | 'Evening';
  reasons: string[];
}

export function RescheduleModal({
  appointment,
  onClose,
}: {
  appointment: OpsAppointment;
  onClose: () => void;
}) {
  const {
    state,
    rescheduleAppointment,
    cancelAppointment,
    addWaitlistItem,
    escalateAppointment,
  } = useOperations();

  const [tab, setTab] = useState<'same-doc' | 'same-hosp' | 'other-hosp'>('same-hosp');
  const [selectedAlt, setSelectedAlt] = useState<SelectedAlt | null>(null);
  const [raceError, setRaceError] = useState<string | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [confirmedNewAppt, setConfirmedNewAppt] = useState<OpsAppointment | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const days = useMemo(() => getNext7Days(), []);
  const alternatives = useMemo(
    () =>
      getSuggestedRescheduleAlternatives(
        appointment,
        state.doctors,
        state.appointments,
        days,
        getSlotsForDoctorAndDate
      ),
    [appointment, state.doctors, state.appointments, days, refreshTick]
  );

  const handleConfirmMove = () => {
    if (!selectedAlt) return;
    setRaceError(null);
    const res = rescheduleAppointment(appointment.id, {
      doctor: selectedAlt.doctor,
      date: selectedAlt.date,
      slotId: selectedAlt.slotId,
      slotTime: selectedAlt.slotTime,
      period: selectedAlt.period,
    });

    if (!res.ok) {
      setRaceError(res.error || 'That slot was just taken. Please pick another refreshed alternative.');
      setSelectedAlt(null);
      setRefreshTick((n) => n + 1);
      return;
    }

    if (res.data) {
      setConfirmedNewAppt(res.data);
    }
  };

  const handleCancelInstead = () => {
    cancelAppointment(appointment.id, 'patient', 'Patient chose to cancel after doctor unavailability');
    onClose();
  };

  const noSlotsAnywhere =
    alternatives.sameDoctorLater.length === 0 &&
    alternatives.sameHospitalOtherDoctor.length === 0 &&
    alternatives.otherHospital.length === 0;

  return (
    <Modal
      open
      onClose={onClose}
      title={confirmedNewAppt ? 'Reschedule Confirmed' : 'Choose an Alternative Appointment'}
      subtitle={
        confirmedNewAppt
          ? 'Old booking marked Closed (Rescheduled) · Exactly 1 active booking remains'
          : `Original booking #${appointment.id} disrupted (${appointment.disruptionReason || 'Doctor unavailable'})`
      }
      maxWidth="max-w-3xl"
    >
      {confirmedNewAppt ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-care-light border border-care-border flex flex-col sm:flex-row items-center gap-5">
            <div className="p-2.5 bg-surface rounded-xl border border-borderSoft shrink-0">
              <QRCodeSVG
                value={JSON.stringify({
                  id: confirmedNewAppt.id,
                  rescheduledFrom: appointment.id,
                  doctor: confirmedNewAppt.doctorName,
                  date: confirmedNewAppt.date,
                  slot: confirmedNewAppt.slotTime,
                })}
                size={110}
              />
            </div>
            <div className="space-y-1.5 text-xs flex-1">
              <div className="flex items-center gap-2 text-care font-bold text-base">
                <CheckCircle2 className="w-5 h-5" /> Rescheduled Successfully!
              </div>
              <div className="text-strong font-bold text-sm">{confirmedNewAppt.doctorName} ({confirmedNewAppt.doctorSpecialty})</div>
              <div className="text-body">{confirmedNewAppt.hospitalName}</div>
              <div className="flex flex-wrap gap-3 text-strong font-semibold pt-1">
                <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-care" /> {confirmedNewAppt.date}</span>
                <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-care" /> {confirmedNewAppt.slotTime}</span>
              </div>
              <div className="pt-1 flex flex-wrap gap-2">
                <TagBadge tone="care">Active Booking #{confirmedNewAppt.id}</TagBadge>
                <TagBadge tone="neutral">Replaces closed #{appointment.id}</TagBadge>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button variant="care" onClick={onClose}>
              Done — Return to My Appointments
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {/* Disrupted Original Booking Summary */}
          <div className="p-3.5 rounded-xl bg-warning-light border border-warning/40 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-bold text-warning flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Disrupted Visit: {appointment.doctorName}
              </div>
              <div className="text-strong mt-0.5">
                {appointment.hospitalName} · {appointment.date} at {appointment.slotTime} · Reason: {appointment.disruptionReason || 'Unavailable'}
              </div>
            </div>
            <TagBadge tone="warning">Action Required</TagBadge>
          </div>

          {raceError && (
            <div className="p-3 rounded-xl bg-emergency-light border border-emergency-border text-emergency font-semibold">
              {raceError}
            </div>
          )}

          {/* Side-by-side Old -> New confirm card when selected */}
          {selectedAlt ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center">
                <div className="md:col-span-5 p-3.5 rounded-xl bg-pageAlt border border-borderSoft space-y-1">
                  <div className="text-[11px] font-bold text-warning">OLD BOOKING (WILL BE CLOSED)</div>
                  <div className="font-bold text-strong">{appointment.doctorName}</div>
                  <div className="text-muted">{appointment.hospitalName}</div>
                  <div className="font-semibold text-strong">{appointment.date} · {appointment.slotTime}</div>
                  <div className="text-muted">Status becomes: Rescheduled (Closed)</div>
                </div>
                <div className="md:col-span-1 flex justify-center">
                  <ArrowRight className="w-5 h-5 text-care" />
                </div>
                <div className="md:col-span-5 p-3.5 rounded-xl bg-care-light border border-care-border space-y-1">
                  <div className="text-[11px] font-bold text-care">NEW BOOKING (SINGLE ACTIVE)</div>
                  <div className="font-bold text-strong">{selectedAlt.doctor.name}</div>
                  <div className="text-body">{selectedAlt.doctor.hospitalName}</div>
                  <div className="font-semibold text-strong">{selectedAlt.date} ({selectedAlt.dateLabel}) · {selectedAlt.slotTime}</div>
                  <div className="text-care font-semibold">Fee: ₹{selectedAlt.doctor.consultationFee} · Confirmed</div>
                </div>
              </div>

              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <Button variant="secondary" size="sm" onClick={() => setSelectedAlt(null)}>
                  Pick a Different Option
                </Button>
                <Button variant="care" size="sm" onClick={handleConfirmMove}>
                  Confirm Reschedule &amp; Close Old Booking
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* 3 Alternative Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTab('same-doc')}
                  className={`px-3 py-2 rounded-xl border font-semibold cursor-pointer ${
                    tab === 'same-doc'
                      ? 'bg-nav text-on-dark border-nav-border'
                      : 'bg-surfaceSoft text-strong border-borderSoft hover:bg-pageAlt'
                  }`}
                >
                  1. Same doctor, another time ({alternatives.sameDoctorLater.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('same-hosp')}
                  className={`px-3 py-2 rounded-xl border font-semibold cursor-pointer ${
                    tab === 'same-hosp'
                      ? 'bg-nav text-on-dark border-nav-border'
                      : 'bg-surfaceSoft text-strong border-borderSoft hover:bg-pageAlt'
                  }`}
                >
                  2. Another doctor, same hospital ({alternatives.sameHospitalOtherDoctor.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('other-hosp')}
                  className={`px-3 py-2 rounded-xl border font-semibold cursor-pointer ${
                    tab === 'other-hosp'
                      ? 'bg-nav text-on-dark border-nav-border'
                      : 'bg-surfaceSoft text-strong border-borderSoft hover:bg-pageAlt'
                  }`}
                >
                  3. Another hospital ({alternatives.otherHospital.length})
                </button>
              </div>

              {noSlotsAnywhere ? (
                <div className="p-5 rounded-xl bg-surfaceSoft border border-borderSoft text-center space-y-3">
                  <ShieldAlert className="w-7 h-7 text-warning mx-auto" />
                  <div className="font-bold text-strong text-sm">No immediate slots available across all 3 options</div>
                  <p className="text-muted">Join our priority callback waitlist or escalate straight to the hospital desk for manual slot insertion.</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button
                      size="sm"
                      variant="info"
                      onClick={() => {
                        addWaitlistItem({
                          appointmentId: appointment.id,
                          patientName: appointment.patientName,
                          specialty: appointment.doctorSpecialty,
                          hospitalName: appointment.hospitalName,
                          note: 'Requested callback when earliest slot opens',
                        });
                        onClose();
                      }}
                    >
                      Join Priority Waitlist
                    </Button>
                    <Button
                      size="sm"
                      variant="warning"
                      onClick={() => {
                        escalateAppointment(appointment.id, 'No alternative slots — escalated to desk');
                        onClose();
                      }}
                    >
                      Escalate to Hospital Desk
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {tab === 'same-doc' &&
                    (alternatives.sameDoctorLater.length === 0 ? (
                      <div className="p-4 rounded-xl bg-surfaceSoft border border-borderSoft text-muted">
                        No open slots for {appointment.doctorName} in the next 7 days outside the unavailability window. Try Tab 2 or Tab 3.
                      </div>
                    ) : (
                      alternatives.sameDoctorLater.map((opt) => (
                        <div
                          key={opt.slotId}
                          className="p-3 rounded-xl border border-borderSoft bg-surface flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <div className="font-bold text-strong">{opt.doctor.name} · {opt.dateLabel} ({opt.date}) at {opt.slotTime}</div>
                            <div className="text-muted">{opt.doctor.hospitalName} · ₹{opt.doctor.consultationFee}</div>
                            <div className="flex flex-wrap gap-1.5">
                              {opt.reasons.map((r) => (
                                <TagBadge key={r} tone="care">{r}</TagBadge>
                              ))}
                            </div>
                          </div>
                          <Button size="sm" variant="care" onClick={() => setSelectedAlt(opt)}>
                            Select Slot
                          </Button>
                        </div>
                      ))
                    ))}

                  {tab === 'same-hosp' &&
                    (alternatives.sameHospitalOtherDoctor.length === 0 ? (
                      <div className="p-4 rounded-xl bg-surfaceSoft border border-borderSoft text-muted">
                        No other doctors open at {appointment.hospitalName}. Check Tab 3 for nearby hospitals.
                      </div>
                    ) : (
                      alternatives.sameHospitalOtherDoctor.map((opt) => (
                        <div
                          key={opt.slotId}
                          className="p-3 rounded-xl border border-borderSoft bg-surface flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <div className="font-bold text-strong">{opt.doctor.name} ({opt.doctor.specialty})</div>
                            <div className="text-muted">{opt.dateLabel} at {opt.slotTime} · Fee ₹{opt.doctor.consultationFee} · ★ {opt.doctor.rating}</div>
                            <div className="flex flex-wrap gap-1.5">
                              {opt.reasons.map((r) => (
                                <TagBadge key={r} tone="info">{r}</TagBadge>
                              ))}
                            </div>
                          </div>
                          <Button size="sm" variant="care" onClick={() => setSelectedAlt(opt)}>
                            Select Doctor &amp; Slot
                          </Button>
                        </div>
                      ))
                    ))}

                  {tab === 'other-hosp' &&
                    (alternatives.otherHospital.length === 0 ? (
                      <div className="p-4 rounded-xl bg-surfaceSoft border border-borderSoft text-muted">
                        No nearby hospital slots found right now.
                      </div>
                    ) : (
                      alternatives.otherHospital.map((opt) => (
                        <div
                          key={opt.slotId}
                          className="p-3 rounded-xl border border-borderSoft bg-surface flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <div className="font-bold text-strong">
                              {opt.doctor.name} · <span className="text-info">{opt.doctor.hospitalName}</span>
                            </div>
                            <div className="text-muted flex items-center gap-2">
                              <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3 text-info" /> {opt.distanceKm} km ({opt.doctor.hospitalArea})</span>
                              <span>·</span>
                              <span>{opt.dateLabel} at {opt.slotTime}</span>
                              <span>·</span>
                              <span>₹{opt.doctor.consultationFee}</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {opt.reasons.map((r) => (
                                <TagBadge key={r} tone="care">{r}</TagBadge>
                              ))}
                            </div>
                          </div>
                          <Button size="sm" variant="care" onClick={() => setSelectedAlt(opt)}>
                            Select Hospital
                          </Button>
                        </div>
                      ))
                    ))}
                </div>
              )}

              {/* Bottom Fallback Actions: Cancel / Escalate */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-borderSoft">
                {!cancelConfirmOpen ? (
                  <button
                    type="button"
                    onClick={() => setCancelConfirmOpen(true)}
                    className="inline-flex items-center gap-1 text-emergency font-semibold hover:underline cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Cancel visit instead
                  </button>
                ) : (
                  <div className="flex items-center gap-2 bg-emergency-light px-3 py-1.5 rounded-xl border border-emergency-border">
                    <span className="text-emergency font-semibold">Confirm cancel?</span>
                    <Button size="sm" variant="emergency" onClick={handleCancelInstead}>
                      Yes, Cancel Visit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setCancelConfirmOpen(false)}>
                      Keep
                    </Button>
                  </div>
                )}

                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    escalateAppointment(appointment.id, 'Patient requested hospital desk assistance');
                    onClose();
                  }}
                >
                  Escalate to Hospital Desk
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
