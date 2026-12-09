import { ArrowLeft, ArrowRight, PlayCircle, Sparkles, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOperations } from '../../context/OperationsContext';
import { isoDateOffset } from '../../data/sampleOperations';
import { Button, TagBadge } from '../ui/Primitives';

interface DemoStepConfig {
  title: string;
  actor: string;
  instruction: string;
  quickActionLabel?: string;
}

const PHASE2_STEPS: DemoStepConfig[] = [
  {
    title: '1. Provider Marks Dr. Meera Deshpande Unavailable',
    actor: 'Provider Desk (Ruby Hall Clinic)',
    instruction:
      'Preview shows 8 confirmed patient visits tomorrow (including Aarav Kulkarni). Click "Trigger Mark Unavailable" below or use the button next to Dr. Meera Deshpande.',
    quickActionLabel: 'Trigger Mark Unavailable (8 Visits)',
  },
  {
    title: '2. Provider Affected Banner & Command Center Alert',
    actor: 'Provider + Admin Sync',
    instruction:
      'All 8 visits automatically flip to amber "Action Required", SMS/WhatsApp logs are recorded, and the Command Center alert counter spikes immediately.',
    quickActionLabel: 'Open Split-Screen (Provider + Patient)',
  },
  {
    title: '3. Patient Sees Notification Bell & Action Needed',
    actor: 'Patient (Aarav Kulkarni)',
    instruction:
      'On Aarav’s "My Visits" screen, notice the amber Action Required banner and unread Bell notification explaining Dr. Meera’s unavailability.',
    quickActionLabel: 'Open Aarav’s Visits Page',
  },
  {
    title: '4. Pick Alternative in 3-Tab Reschedule Modal',
    actor: 'Patient Self-Service',
    instruction:
      'Click "Choose Another Slot / Doctor" on Aarav’s visit to browse Same Doctor Later, Another Doctor Same Hospital (Ruby Hall), or Nearby Pune Hospitals.',
  },
  {
    title: '5. Strict 1 Active Booking Per Visit Verified',
    actor: 'Atomic Invariant',
    instruction:
      'Confirming marks the old visit "Rescheduled (Closed)" in Past / Closed with a cross-link ID ("Replaced by #NEW-ID") and leaves strictly 1 Confirmed visit.',
    quickActionLabel: 'Simulate 2 More Patient Responses',
  },
  {
    title: '6. Live Counter Drop & Mini Donut Update',
    actor: 'Wakanda Medical Response System',
    instruction:
      'Look at the Command Center counters: Pending dropped while Resolved climbed, and the Activity Feed logged every single reschedule step in real time.',
    quickActionLabel: 'Switch to Command Center',
  },
  {
    title: '7. War-Room Overview Ready for Judges',
    actor: 'Command Officer Deshmukh',
    instruction:
      'Explore KPI sparklines, Needs Admin Attention queue, Pune Area Heat tiles, Requests Kanban, or run Built-in Integrity Checks (5/5 PASS) anytime.',
  },
];

export function Phase2DemoWalkthrough() {
  const { navigate } = useApp();
  const {
    state,
    phase2DemoStep,
    setPhase2DemoStep,
    setActiveRole,
    setSplitDemoMode,
    setSplitLeftRole,
    setSplitRightRole,
    markDoctorUnavailable,
    simulatePatientResponses,
    affectedStats,
    unresolvedAttentionCount,
  } = useOperations();

  if (phase2DemoStep === null) return null;

  const stepIdx = Math.max(0, Math.min(PHASE2_STEPS.length - 1, phase2DemoStep));
  const step = PHASE2_STEPS[stepIdx];
  const tomorrow = isoDateOffset(1);

  const runQuickAction = () => {
    if (stepIdx === 0) {
      setSplitDemoMode(false);
      setActiveRole('provider');
      markDoctorUnavailable({
        doctorId: 'doc_meera_deshpande',
        startDate: tomorrow,
        endDate: tomorrow,
        windowLabel: 'Full day tomorrow',
        periodFilter: 'All',
        reason: 'Emergency surgery',
        note: 'Phase 2 Judge Walkthrough Demo',
      });
      setPhase2DemoStep(1);
    } else if (stepIdx === 1) {
      setSplitLeftRole('provider');
      setSplitRightRole('patient');
      setSplitDemoMode(true);
      setPhase2DemoStep(2);
    } else if (stepIdx === 2) {
      setSplitDemoMode(false);
      setActiveRole('patient');
      navigate('appointments');
    } else if (stepIdx === 4) {
      simulatePatientResponses(2);
      setPhase2DemoStep(5);
    } else if (stepIdx === 5) {
      setSplitDemoMode(false);
      setActiveRole('admin');
      navigate('command-center');
      setPhase2DemoStep(6);
    }
  };

  const goStep = (next: number) => {
    if (next < 0 || next >= PHASE2_STEPS.length) {
      setPhase2DemoStep(null);
      return;
    }
    setPhase2DemoStep(next);
    if (next === 0) {
      setSplitDemoMode(false);
      setActiveRole('provider');
    } else if (next === 2) {
      setSplitLeftRole('provider');
      setSplitRightRole('patient');
      setSplitDemoMode(true);
    } else if (next === 5 || next === 6) {
      setSplitDemoMode(false);
      setActiveRole('admin');
    }
  };

  const meera = state.doctors.find((d) => d.id === 'doc_meera_deshpande');

  return (
    <div
      className="fixed bottom-16 md:bottom-5 right-4 z-50 w-[min(430px,calc(100vw-2rem))] rounded-2xl bg-nav text-nav-text border-2 border-care-bright shadow-2xl p-4 space-y-3 no-print"
      role="region"
      aria-label="Phase 2 guided judge demo"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <PlayCircle className="w-4 h-4 text-care-bright shrink-0" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-care-bright">
            Phase 2 Demo · Step {stepIdx + 1} / {PHASE2_STEPS.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setPhase2DemoStep(null)}
          aria-label="Close Phase 2 Demo walkthrough"
          className="text-nav-muted hover:text-on-dark cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Live state strip */}
      <div className="flex flex-wrap gap-1.5 text-[11px]">
        <TagBadge tone={meera?.availabilityStatus === 'Unavailable' ? 'warning' : 'care'}>
          Dr. Meera: {meera?.availabilityStatus ?? 'Available'}
        </TagBadge>
        <TagBadge tone={affectedStats.pending > 0 ? 'warning' : 'neutral'}>
          Pending Disrupted: {affectedStats.pending}
        </TagBadge>
        <TagBadge tone="care">Resolved: {affectedStats.resolved}</TagBadge>
        <TagBadge tone={unresolvedAttentionCount > 0 ? 'emergency' : 'care'}>
          Alerts: {unresolvedAttentionCount}
        </TagBadge>
      </div>

      <div className="space-y-1">
        <div className="text-[11px] font-semibold text-nav-muted">{step.actor}</div>
        <h3 className="text-sm font-bold text-on-dark leading-snug">{step.title}</h3>
        <p className="text-xs text-nav-text/85 leading-relaxed">{step.instruction}</p>
      </div>

      {step.quickActionLabel && (
        <Button size="sm" variant="care" className="w-full" onClick={runQuickAction}>
          <Sparkles className="w-3.5 h-3.5" />
          <span>{step.quickActionLabel}</span>
        </Button>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-nav-border">
        <button
          type="button"
          onClick={() => goStep(stepIdx - 1)}
          disabled={stepIdx === 0}
          className="inline-flex items-center gap-1 text-xs font-semibold text-nav-muted hover:text-on-dark disabled:opacity-40 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Prev
        </button>

        <div className="flex items-center gap-1">
          {PHASE2_STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => goStep(idx)}
              aria-label={`Go to demo step ${idx + 1}`}
              className={`w-2 h-2 rounded-full cursor-pointer transition-all ${
                idx === stepIdx ? 'bg-care-bright w-4' : 'bg-nav-border hover:bg-nav-muted'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => goStep(stepIdx + 1)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-care-bright hover:underline cursor-pointer"
        >
          {stepIdx === PHASE2_STEPS.length - 1 ? 'Finish' : 'Next'} <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
