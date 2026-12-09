import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Armchair,
  BedDouble,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Printer,
  Share2,
  User,
  Video,
} from 'lucide-react';
import type { Hospital, OpsAppointment, OpsDoctor, PriorityCategory } from '../../types';
import { useApp } from '../../context/AppContext';
import { useOperations } from '../../context/OperationsContext';
import { getDoctorsForHospital, getNext7Days, getSlotsForDoctorAndDate } from '../../data/doctors';
import { SAMPLE_PERSONAS } from '../../data/sampleOperations';
import { canReserveSeatsAtomically, createReservationWindow } from '../../lib/layout/reservation';
import { Button, Modal, TagBadge } from '../ui/Primitives';
import { HospitalTourPanel } from '../tour/HospitalTourModal';
import { TravelPlanner } from '../travel/TravelPlanner';

interface BookingWizardModalProps {
  hospital: Hospital | null;
  initialDoctorId?: string;
  initialBookingKind?: 'opd' | 'bed';
  onClose: () => void;
}

function downloadIcs(appt: OpsAppointment) {
  const start = appt.date.replace(/-/g, '') + 'T100000';
  const end = appt.date.replace(/-/g, '') + 'T104500';
  const summary =
    appt.bookingKind === 'bed'
      ? `Hospital Bed Reserved: ${appt.seatLabel || 'Ward Bed'} (${appt.hospitalName})`
      : `Doctor Visit: ${appt.doctorName} (${appt.hospitalName})`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CareConnectPune//Appointment//EN',
    'BEGIN:VEVENT',
    `UID:${appt.id}@careconnectpune.local`,
    `DTSTAMP:${start}Z`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${summary}`,
    `LOCATION:${appt.hospitalName}, ${appt.hospitalAddress}`,
    `DESCRIPTION:Booking #${appt.id} | Token #${appt.tokenNumber} | ${appt.bookingKind === 'bed' ? 'Bed' : 'Seat'}: ${appt.seatLabel || 'General'} | Reason: ${appt.reason}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `careconnect-${appt.id}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function BookingWizardModal({
  hospital,
  initialDoctorId,
  initialBookingKind = 'opd',
  onClose,
}: BookingWizardModalProps) {
  const {
    seatReservations,
    addSeatReservation,
    healthRecords,
    pushToast,
    navigate,
  } = useApp();
  const { state: opsState, bookAppointment } = useOperations();

  // Merge OperationsStore doctors for this hospital with fallback deterministic generator
  const doctors = useMemo(() => {
    if (!hospital) return [];
    const fromStore = opsState.doctors.filter((d) => d.hospitalId === hospital.id);
    if (fromStore.length > 0) return fromStore;
    return getDoctorsForHospital(hospital).map(
      (d): OpsDoctor => ({
        ...d,
        hospitalName: hospital.name,
        hospitalArea: hospital.area,
        hospitalType: hospital.type,
        acceptedSchemes: hospital.acceptedSchemes,
        isOpenNow: hospital.isOpenNow !== false,
        availableToday: true,
        availableTomorrow: true,
        availabilityStatus: 'Available',
        unavailableRanges: [],
      })
    );
  }, [hospital, opsState.doctors]);

  const days = useMemo(() => getNext7Days(), []);

  const [bookingKind, setBookingKind] = useState<'opd' | 'bed'>(initialBookingKind);
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [selectedDoctor, setSelectedDoctor] = useState<OpsDoctor | null>(
    () => doctors.find((d) => d.id === initialDoctorId) ?? doctors[0] ?? null
  );
  const [selectedDate, setSelectedDate] = useState<string>(days[0]?.date ?? '');
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [selectedSlotTime, setSelectedSlotTime] = useState<string>('');
  const [selectedSlotPeriod, setSelectedSlotPeriod] = useState<'Morning' | 'Afternoon' | 'Evening'>('Morning');

  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [selectedSeatLabels, setSelectedSeatLabels] = useState<string[]>([]);
  const [selectedBedType, setSelectedBedType] = useState<string | undefined>(undefined);
  const [selectedFloorName, setSelectedFloorName] = useState<string | undefined>(undefined);
  const [seatPriority, setSeatPriority] = useState<PriorityCategory>('general');
  const [seatPartySize, setSeatPartySize] = useState<number>(1);

  const [patientName, setPatientName] = useState(SAMPLE_PERSONAS.patient.name);
  const [patientAge, setPatientAge] = useState(String(SAMPLE_PERSONAS.patient.age));
  const [patientPhone, setPatientPhone] = useState(SAMPLE_PERSONAS.patient.phone);
  const [reason, setReason] = useState('Consultation & fever checkup');
  const [bookingForOther, setBookingForOther] = useState(false);
  const [teleconsult, setTeleconsult] = useState(false);
  const [sharedRecordIds, setSharedRecordIds] = useState<string[]>([]);

  const [confirmedAppt, setConfirmedAppt] = useState<OpsAppointment | null>(null);

  if (!hospital) return null;

  const activeDoctor = selectedDoctor ?? doctors[0];
  const slots = activeDoctor
    ? getSlotsForDoctorAndDate(activeDoctor.id, selectedDate, opsState.appointments, activeDoctor.unavailableRanges)
    : [];

  const handleKindSwitch = (kind: 'opd' | 'bed') => {
    setBookingKind(kind);
    setSelectedSeatIds([]);
    setSelectedSeatLabels([]);
    setSelectedBedType(undefined);
    setSelectedFloorName(undefined);
    if (kind === 'bed' && reason === 'Consultation & fever checkup') {
      setReason('Hospital bed admission & doctor care');
    } else if (kind === 'opd' && reason === 'Hospital bed admission & doctor care') {
      setReason('Consultation & fever checkup');
    }
  };

  const handleConfirmBooking = () => {
    if (!activeDoctor || !selectedSlotId) return;

    const { from, until } = createReservationWindow(selectedDate, selectedSlotTime);
    if (
      selectedSeatIds.length > 0 &&
      !canReserveSeatsAtomically(seatReservations, hospital.id, selectedSeatIds, from, until)
    ) {
      pushToast({
        title: bookingKind === 'bed' ? 'Bed just reserved' : 'Seat just reserved',
        description: `Someone else held that ${bookingKind === 'bed' ? 'bed' : 'seat'} for this time. Please pick another.`,
        tone: 'warning',
      });
      setStep(3);
      return;
    }

    const tokenNumber = 14 + (opsState.appointments.length % 40);
    const apptId = `${bookingKind === 'bed' ? 'bed' : 'appt'}_${Date.now().toString(36)}`;
    const now = new Date().toISOString();
    const appt: OpsAppointment = {
      id: apptId,
      patientId: bookingForOther ? `pat_${Date.now().toString(36)}` : SAMPLE_PERSONAS.patient.id,
      hospitalId: hospital.id,
      hospitalName: hospital.name,
      hospitalAddress: hospital.address,
      hospitalArea: hospital.area,
      doctorId: activeDoctor.id,
      doctorName: activeDoctor.name,
      doctorSpecialty: activeDoctor.specialty,
      date: selectedDate,
      slotId: selectedSlotId,
      slotTime: selectedSlotTime,
      period: selectedSlotPeriod,
      patientName: patientName.trim() || SAMPLE_PERSONAS.patient.name,
      patientAge: Number(patientAge) || 30,
      patientPhone: patientPhone.trim() || '9822000000',
      reason: reason.trim() || (bookingKind === 'bed' ? 'Bed Admission' : 'General Consultation'),
      urgencyTag: 'Routine',
      bookingForOther,
      teleconsult: bookingKind === 'bed' ? false : teleconsult,
      sharedRecordIds,
      seatId: selectedSeatIds[0],
      seatLabel: selectedSeatLabels.join(', ') || undefined,
      bookingKind,
      bedType: bookingKind === 'bed' ? selectedBedType || 'General Ward Bed' : undefined,
      floorName: bookingKind === 'bed' ? selectedFloorName || '1st Floor (Wards & Maternity)' : undefined,
      tokenNumber,
      nowServingToken: Math.max(1, tokenNumber - 3),
      estimatedWaitMinutes: bookingKind === 'bed' ? 5 : Math.max(5, hospital.averageOpdWaitMinutes - 4),
      fee: bookingKind === 'bed' ? activeDoctor.consultationFee * 2 : activeDoctor.consultationFee,
      status: 'Confirmed',
      originalVisitKey: `visit_${apptId}`,
      createdAt: now,
      updatedAt: now,
      timeline: [
        { status: 'Pending', at: now, note: 'Booking submitted' },
        { status: 'Confirmed', at: now, note: 'Slot locked atomically & confirmed' },
      ],
    };

    const res = bookAppointment(appt);
    if (!res.ok) {
      pushToast({ title: 'Slot Unavailable', description: res.error, tone: 'emergency' });
      setStep(2);
      return;
    }

    if (selectedSeatIds.length > 0) {
      addSeatReservation({
        id: `sr_${Date.now()}`,
        hospitalId: hospital.id,
        seatIds: selectedSeatIds,
        seatLabels: selectedSeatLabels,
        appointmentId: apptId,
        reservedFrom: from,
        reservedUntil: until,
        priorityCategory: seatPriority,
        partySize: seatPartySize,
      });
    }

    setConfirmedAppt(appt);
    setStep(5);
    pushToast({
      title: bookingKind === 'bed' ? 'Hospital Bed Confirmed!' : 'Appointment Confirmed!',
      description:
        bookingKind === 'bed'
          ? `Bed ${appt.seatLabel || 'Assigned'} at ${hospital.name}`
          : `Booking #${appt.id} · Token #${tokenNumber}`,
      tone: 'care',
    });
  };

  const stepLabels =
    bookingKind === 'bed'
      ? ['1. Booking Type & Doctor', '2. Check-In Time', '3. Pick Bed', '4. Patient', '5. Bed Pass']
      : ['1. Booking Type & Doctor', '2. Date & Slot', '3. Waiting Seat', '4. Patient', '5. Confirmed'];

  return (
    <Modal
      open
      onClose={onClose}
      title={`${bookingKind === 'bed' ? 'Book a Hospital Bed' : 'Book Visit'} — ${hospital.name}`}
      subtitle={`${hospital.area} · Sample booking & instant seat/bed pass`}
      maxWidth="max-w-4xl"
    >
      <div className="space-y-5">
        {/* Progress Stepper */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {stepLabels.map((lbl, idx) => {
            const num = (idx + 1) as 1 | 2 | 3 | 4 | 5;
            const active = step === num;
            const done = step > num;
            return (
              <div
                key={lbl}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border ${
                  active
                    ? 'bg-care text-on-dark border-care'
                    : done
                    ? 'bg-care-light text-care border-care-border'
                    : 'bg-surfaceSoft text-muted border-borderSoft'
                }`}
              >
                {lbl}
              </div>
            );
          })}
        </div>

        {/* Step 1: Booking Kind & Doctor */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleKindSwitch('opd')}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  bookingKind === 'opd'
                    ? 'border-care bg-care-light/40 shadow-sm'
                    : 'border-borderSoft bg-surface hover:bg-surfaceSoft'
                }`}
              >
                <div className={`p-2 rounded-lg ${bookingKind === 'opd' ? 'bg-care text-on-dark' : 'bg-surfaceSoft text-strong'}`}>
                  <Armchair className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-sm text-strong">OPD Doctor Visit + Seat</div>
                  <div className="text-xs text-muted mt-0.5">
                    See a doctor and reserve a waiting-hall chair before visiting.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleKindSwitch('bed')}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  bookingKind === 'bed'
                    ? 'border-info bg-info-light/60 shadow-sm'
                    : 'border-borderSoft bg-surface hover:bg-surfaceSoft'
                }`}
              >
                <div className={`p-2 rounded-lg ${bookingKind === 'bed' ? 'bg-info text-on-dark' : 'bg-surfaceSoft text-strong'}`}>
                  <BedDouble className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-sm text-strong">Hospital Bed Booking</div>
                  <div className="text-xs text-muted mt-0.5">
                    Reserve a Ward, Maternity, ICU, or Emergency bed ({hospital.beds.generalAvailable} Ward · {hospital.beds.icuAvailable} ICU free).
                  </div>
                </div>
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-muted">
              <span>{bookingKind === 'bed' ? 'Choose admitting doctor:' : 'Choose a doctor (Sample data):'}</span>
              <TagBadge tone="warning">Sample Schedule</TagBadge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {doctors.map((doc) => {
                const chosen = activeDoctor?.id === doc.id;
                const isUnavail = doc.availabilityStatus === 'Unavailable';
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setSelectedDoctor(doc)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      chosen ? 'border-care bg-care-light/40 shadow-sm' : 'border-borderSoft bg-surface hover:bg-surfaceSoft'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-xl bg-nav text-on-dark font-bold flex items-center justify-center shrink-0">
                        {doc.initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold text-sm text-strong truncate">{doc.name}</div>
                          {isUnavail && <TagBadge tone="warning">Partial Unavail.</TagBadge>}
                        </div>
                        <div className="text-xs text-info font-medium">{doc.specialty}</div>
                        <div className="text-[11px] text-muted mt-0.5">{doc.qualifications} · {doc.yearsOfExperience} yrs exp</div>
                        <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                          <span className="font-bold text-strong tabular-nums">₹{doc.consultationFee}</span>
                          <span className="text-muted">· {doc.demoRegNo}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end">
              <Button variant={bookingKind === 'bed' ? 'info' : 'care'} onClick={() => setStep(2)}>
                Continue to Date &amp; Time
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Date & Slot */}
        {step === 2 && activeDoctor && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>
                {bookingKind === 'bed' ? 'Bed admission check-in under' : 'Booking with'}{' '}
                <strong className="text-strong">{activeDoctor.name}</strong> ({activeDoctor.specialty})
              </span>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-surface border border-borderSoft inline-block" /> Available</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-pageAlt inline-block" /> Booked</span>
                <span className="inline-flex items-center gap-1 text-warning"><span className="w-2.5 h-2.5 rounded bg-warning-light border border-warning/40 inline-block" /> Blocked (Doctor Unavail.)</span>
              </div>
            </div>

            {/* 7-day strip */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {days.map((d) => (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => {
                    setSelectedDate(d.date);
                    setSelectedSlotId('');
                  }}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold shrink-0 cursor-pointer ${
                    selectedDate === d.date
                      ? 'bg-nav text-on-dark border-nav-border'
                      : 'bg-surfaceSoft text-strong border-borderSoft hover:bg-pageAlt'
                  }`}
                >
                  <div>{d.label}</div>
                  <div className="text-[10px] opacity-80">{d.dayShort}</div>
                </button>
              ))}
            </div>

            {/* Slots by Period */}
            {(['Morning', 'Afternoon', 'Evening'] as const).map((period) => {
              const group = slots.filter((s) => s.period === period);
              return (
                <div key={period} className="space-y-1.5">
                  <div className="text-xs font-bold text-strong">{period}</div>
                  <div className="flex flex-wrap gap-2">
                    {group.map((slot) => {
                      const isBlocked = slot.status === 'blocked';
                      const disabled = slot.status !== 'available';
                      const chosen = selectedSlotId === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={disabled}
                          title={isBlocked ? 'Doctor unavailable in this window' : slot.status === 'booked' ? 'Already booked' : 'Select slot'}
                          onClick={() => {
                            setSelectedSlotId(slot.id);
                            setSelectedSlotTime(slot.time);
                            setSelectedSlotPeriod(slot.period);
                          }}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                            isBlocked
                              ? 'bg-warning-light text-warning border-warning/40 line-through cursor-not-allowed'
                              : disabled
                              ? 'bg-pageAlt text-muted border-borderSoft line-through opacity-60 cursor-not-allowed'
                              : chosen
                              ? 'bg-care text-on-dark border-care cursor-pointer'
                              : 'bg-surface text-strong border-borderSoft hover:border-care cursor-pointer'
                          }`}
                        >
                          {slot.time} {isBlocked ? '(Blocked)' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="flex justify-between pt-2">
              <Button variant="secondary" onClick={() => setStep(1)}>Back</Button>
              <Button variant={bookingKind === 'bed' ? 'info' : 'care'} disabled={!selectedSlotId} onClick={() => setStep(3)}>
                {bookingKind === 'bed' ? 'Choose Hospital Bed' : 'Choose Waiting Seat (Optional)'}
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Seat OR Bed Selection */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-info-light border border-borderSoft flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-strong font-medium">
                {bookingKind === 'bed' ? (
                  <>
                    <BedDouble className="w-4 h-4 text-info" />
                    <span>
                      Tap any green hospital bed with a pillow for check-in at <strong>{selectedSlotTime}</strong>, or click <strong>Assign Best Bed</strong>.
                    </span>
                  </>
                ) : (
                  <>
                    <Armchair className="w-4 h-4 text-info" />
                    <span>
                      Optional: Pick a waiting chair for <strong>{selectedSlotTime}</strong>.
                    </span>
                  </>
                )}
              </div>
              {selectedSeatLabels.length > 0 && (
                <TagBadge tone={bookingKind === 'bed' ? 'info' : 'care'}>
                  {bookingKind === 'bed' ? 'Bed' : 'Seat'}: {selectedSeatLabels.join(', ')}
                </TagBadge>
              )}
            </div>

            <HospitalTourPanel
              hospital={hospital}
              selectionMode={bookingKind === 'bed' ? 'bed-only' : 'seat-only'}
              initialFloorLevel={bookingKind === 'bed' ? 1 : 0}
              selectedSeatIds={selectedSeatIds}
              onSeatsConfirmed={(ids, labels, prio, size, meta) => {
                setSelectedSeatIds(ids);
                setSelectedSeatLabels(labels);
                setSeatPriority(prio);
                setSeatPartySize(size);
                if (meta?.bedType) setSelectedBedType(meta.bedType);
                if (meta?.floorName) setSelectedFloorName(meta.floorName);
              }}
            />

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <Button variant="secondary" onClick={() => setStep(2)}>Back</Button>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setSelectedSeatIds([]);
                    setSelectedSeatLabels([]);
                    setStep(4);
                  }}
                >
                  {bookingKind === 'bed' ? 'Assign at Reception Instead' : 'Skip Seat'}
                </Button>
                <Button variant={bookingKind === 'bed' ? 'info' : 'care'} onClick={() => setStep(4)}>
                  {selectedSeatLabels.length > 0
                    ? `Keep ${bookingKind === 'bed' ? 'Bed' : 'Seat'} (${selectedSeatLabels.join(', ')}) & Continue`
                    : 'Continue to Patient Details'}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Patient Details */}
        {step === 4 && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-3">
              <label className="inline-flex items-center gap-2 font-medium text-strong cursor-pointer">
                <input
                  type="checkbox"
                  checked={bookingForOther}
                  onChange={(e) => setBookingForOther(e.target.checked)}
                  className="accent-care"
                />
                Booking for a family member / elderly parent
              </label>
              {bookingKind === 'opd' && activeDoctor?.teleconsultEligible && (
                <label className="inline-flex items-center gap-2 font-medium text-info cursor-pointer">
                  <input
                    type="checkbox"
                    checked={teleconsult}
                    onChange={(e) => setTeleconsult(e.target.checked)}
                    className="accent-info"
                  />
                  <Video className="w-3.5 h-3.5" /> Video call instead of visiting in person
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-strong mb-1">Patient Full Name</label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>
              <div>
                <label className="block font-semibold text-strong mb-1">Age</label>
                <input
                  type="number"
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>
              <div>
                <label className="block font-semibold text-strong mb-1">Mobile Number</label>
                <input
                  type="tel"
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-strong mb-1">
                {bookingKind === 'bed' ? 'Admission Reason / Ward Notes' : 'Symptoms / Visit Reason'}
              </label>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
              />
            </div>

            {healthRecords.length > 0 && (
              <div className="p-3 rounded-xl bg-surfaceSoft border border-borderSoft space-y-1.5">
                <div className="font-semibold text-strong">Share Records from Health Vault:</div>
                <div className="flex flex-wrap gap-2">
                  {healthRecords.map((rec) => {
                    const checked = sharedRecordIds.includes(rec.id);
                    return (
                      <label key={rec.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface border border-borderSoft cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSharedRecordIds((prev) =>
                              checked ? prev.filter((id) => id !== rec.id) : [...prev, rec.id]
                            )
                          }
                        />
                        <span>{rec.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-between pt-2">
              <Button variant="secondary" onClick={() => setStep(3)}>Back</Button>
              <Button variant={bookingKind === 'bed' ? 'info' : 'care'} onClick={handleConfirmBooking}>
                {bookingKind === 'bed' ? 'Confirm Bed & Get Admission QR' : 'Confirm Visit & Get QR'}
              </Button>
            </div>
          </div>
        )}

        {/* Step 5: Confirmation */}
        {step === 5 && confirmedAppt && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-care-light border border-care-border flex flex-col sm:flex-row items-center gap-5">
              <div className="p-3 bg-surface rounded-xl border border-borderSoft shrink-0">
                <QRCodeSVG
                  value={JSON.stringify({
                    id: confirmedAppt.id,
                    kind: confirmedAppt.bookingKind || 'opd',
                    token: confirmedAppt.tokenNumber,
                    hospital: confirmedAppt.hospitalName,
                    seatOrBed: confirmedAppt.seatLabel || 'General',
                  })}
                  size={112}
                />
              </div>
              <div className="space-y-1.5 text-xs flex-1">
                <div className="flex flex-wrap items-center gap-2 text-care font-bold text-base">
                  <CheckCircle2 className="w-5 h-5" />{' '}
                  {confirmedAppt.bookingKind === 'bed' ? 'Hospital Bed Confirmed!' : 'Appointment Confirmed!'}
                  <TagBadge tone="care">Booking #{confirmedAppt.id}</TagBadge>
                  <TagBadge tone="care">{confirmedAppt.status}</TagBadge>
                </div>
                <div className="text-strong font-bold text-sm">{confirmedAppt.hospitalName}</div>
                <div className="text-body">
                  {confirmedAppt.doctorName} ({confirmedAppt.doctorSpecialty}) · Patient: {confirmedAppt.patientName}
                </div>
                <div className="flex flex-wrap gap-3 text-strong font-semibold pt-1">
                  <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-care" /> {confirmedAppt.date}</span>
                  <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-care" /> {confirmedAppt.slotTime}</span>
                  <span className="inline-flex items-center gap-1"><User className="w-3.5 h-3.5 text-care" /> Token #{confirmedAppt.tokenNumber}</span>
                </div>
                {confirmedAppt.seatLabel && (
                  <div className="pt-1 flex flex-wrap gap-2">
                    <TagBadge tone={confirmedAppt.bookingKind === 'bed' ? 'info' : 'care'}>
                      {confirmedAppt.bookingKind === 'bed'
                        ? `Bed: ${confirmedAppt.seatLabel} (${confirmedAppt.bedType || 'Ward'})`
                        : `Reserved Seat: ${confirmedAppt.seatLabel}`}
                    </TagBadge>
                    {confirmedAppt.floorName && (
                      <TagBadge tone="neutral">{confirmedAppt.floorName}</TagBadge>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* What to bring */}
            <div className="p-3.5 rounded-xl bg-surfaceSoft border border-borderSoft text-xs space-y-1.5">
              <div className="font-bold text-strong flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-info" /> What to bring to reception
              </div>
              <ul className="list-disc pl-5 text-body space-y-0.5">
                <li>Government photo ID (Aadhaar / PAN / Voter ID) and PM-JAY or MJPJAY card if applicable</li>
                <li>Previous prescriptions, lab reports, and current medication list</li>
                <li>Arrive 15 minutes early and show this Check-In QR pass</li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => downloadIcs(confirmedAppt)}>
                  <Download className="w-3.5 h-3.5" /> Add to Calendar (.ics)
                </Button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `CareConnect Pune Confirmed (#${confirmedAppt.id}): ${confirmedAppt.hospitalName} on ${confirmedAppt.date} at ${confirmedAppt.slotTime}. Token #${confirmedAppt.tokenNumber}.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-borderSoft text-xs font-semibold text-strong hover:bg-pageAlt"
                >
                  <Share2 className="w-3.5 h-3.5 text-care" /> Share on WhatsApp
                </a>
                <Button size="sm" variant="secondary" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" /> Print Slip
                </Button>
              </div>
              <Button
                variant="care"
                onClick={() => {
                  onClose();
                  navigate('appointments');
                }}
              >
                View My Appointments
              </Button>
            </div>

            <TravelPlanner hospital={hospital} appointmentTime={confirmedAppt.slotTime} compact />
          </div>
        )}
      </div>
    </Modal>
  );
}
