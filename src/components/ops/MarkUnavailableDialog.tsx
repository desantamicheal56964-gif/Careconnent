import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarX2 } from 'lucide-react';
import { useOperations } from '../../context/OperationsContext';
import { isoDateOffset } from '../../data/sampleOperations';
import type { OpsDoctor } from '../../types';
import { Button, Modal, TagBadge } from '../ui/Primitives';

const REASONS = [
  'Emergency surgery',
  'Sudden illness',
  'Personal emergency',
  'Medical conference',
  'Other',
];

export function MarkUnavailableDialog({
  doctor,
  onClose,
}: {
  doctor: OpsDoctor;
  onClose: () => void;
}) {
  const { state, markDoctorUnavailable } = useOperations();

  const today = isoDateOffset(0);
  const tomorrow = isoDateOffset(1);
  const dayAfter = isoDateOffset(2);

  const [preset, setPreset] = useState<'today' | 'tomorrow' | 'both' | 'custom'>('tomorrow');
  const [customStart, setCustomStart] = useState(tomorrow);
  const [customEnd, setCustomEnd] = useState(dayAfter);
  const [periodFilter, setPeriodFilter] = useState<'All' | 'Morning' | 'Afternoon' | 'Evening'>('All');
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState('');

  const { startDate, endDate, windowLabel } = useMemo(() => {
    if (preset === 'today') return { startDate: today, endDate: today, windowLabel: `Today (${periodFilter === 'All' ? 'Full day' : periodFilter})` };
    if (preset === 'tomorrow') return { startDate: tomorrow, endDate: tomorrow, windowLabel: `Tomorrow (${periodFilter === 'All' ? 'Full day' : periodFilter})` };
    if (preset === 'both') return { startDate: today, endDate: tomorrow, windowLabel: `Today & Tomorrow (${periodFilter === 'All' ? 'Full day' : periodFilter})` };
    return { startDate: customStart, endDate: customEnd >= customStart ? customEnd : customStart, windowLabel: `${customStart} to ${customEnd} (${periodFilter})` };
  }, [preset, today, tomorrow, customStart, customEnd, periodFilter]);

  const affectedPreview = useMemo(() => {
    return state.appointments.filter(
      (a) =>
        a.doctorId === doctor.id &&
        (a.status === 'Confirmed' || a.status === 'Pending') &&
        a.date >= startDate &&
        a.date <= endDate &&
        (periodFilter === 'All' || a.period === periodFilter)
    );
  }, [state.appointments, doctor.id, startDate, endDate, periodFilter]);

  const handleConfirm = () => {
    markDoctorUnavailable({
      doctorId: doctor.id,
      startDate,
      endDate,
      windowLabel,
      periodFilter,
      reason,
      note: note.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Mark ${doctor.name} Unavailable`}
      subtitle={`${doctor.hospitalName} · ${doctor.specialty}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'today', label: 'Today' },
            { id: 'tomorrow', label: 'Tomorrow' },
            { id: 'both', label: 'Today + Tomorrow' },
            { id: 'custom', label: 'Date Range' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id as typeof preset)}
              className={`px-3 py-2 rounded-xl border font-semibold cursor-pointer ${
                preset === item.id
                  ? 'bg-nav text-on-dark border-nav-border'
                  : 'bg-surfaceSoft text-strong border-borderSoft hover:bg-pageAlt'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-strong mb-1">Start Date</label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
              />
            </div>
            <div>
              <label className="block font-semibold text-strong mb-1">End Date</label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-strong mb-1">Time Window</label>
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value as typeof periodFilter)}
              className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            >
              <option value="All">Full Day (Morning, Afternoon, Evening)</option>
              <option value="Morning">Morning only (9 AM – 1 PM)</option>
              <option value="Afternoon">Afternoon only (2 PM – 5 PM)</option>
              <option value="Evening">Evening only (5:30 PM – 8 PM)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-strong mb-1">Reason</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            >
              {REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-strong mb-1">Note for Hospital Desk &amp; Patients (Optional)</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Called into Cath Lab emergency procedure"
            className="w-full px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
          />
        </div>

        {/* Live Preview of Impact BEFORE Confirming */}
        <div
          className={`p-4 rounded-xl border space-y-2 ${
            affectedPreview.length > 0
              ? 'bg-warning-light border-warning/50'
              : 'bg-surfaceSoft border-borderSoft'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold text-sm text-strong flex items-center gap-2">
              <AlertTriangle className={`w-4 h-4 ${affectedPreview.length > 0 ? 'text-warning' : 'text-care'}`} />
              This will affect <span className="tabular-nums underline">{affectedPreview.length} booked appointment{affectedPreview.length === 1 ? '' : 's'}</span>
            </div>
            <TagBadge tone={affectedPreview.length > 0 ? 'warning' : 'care'}>
              {windowLabel}
            </TagBadge>
          </div>

          {affectedPreview.length > 0 ? (
            <div className="max-h-40 overflow-y-auto space-y-1.5 pt-1">
              {affectedPreview.map((a) => (
                <div
                  key={a.id}
                  className="px-2.5 py-1.5 rounded-lg bg-surface border border-borderSoft flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-bold text-strong">{a.patientName}</span>
                    <span className="text-muted"> · {a.date} {a.slotTime} · {a.reason}</span>
                  </div>
                  <TagBadge tone={a.urgencyTag === 'Critical Follow-up' ? 'emergency' : a.urgencyTag === 'Urgent' ? 'warning' : 'neutral'}>
                    {a.urgencyTag}
                  </TagBadge>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-muted">No confirmed bookings in this window — slots will still be marked Blocked.</div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="warning" onClick={handleConfirm}>
            <CalendarX2 className="w-4 h-4" /> Confirm Unavailable &amp; Notify Patients ({affectedPreview.length})
          </Button>
        </div>
      </div>
    </Modal>
  );
}
