import { ArrowRight, PlayCircle, X } from 'lucide-react';
import { useApp, type AppPage } from '../../context/AppContext';
import { Button } from '../ui/Primitives';

interface DemoStep {
  title: string;
  description: string;
  page: AppPage;
  cta: string;
}

const DEMO_STEPS: DemoStep[] = [
  {
    title: 'Step 1/5 — Patient Story: Child High Fever in Hadapsar',
    description:
      'Your location is set to Hadapsar, Pune. Try tapping the Marathi or English pediatric high-fever example in the AI Health Guide to inspect Urgency Scoring & Pediatrics routing.',
    page: 'guide',
    cta: 'Go to Ranked Finder',
  },
  {
    title: 'Step 2/5 — Smart Pune Hospital Map & Pediatrics Ranking',
    description:
      'Every real Pune hospital near Hadapsar is scored across 10 criteria (ETA, ICU/Pediatric beds, OPD wait, Comfort & crowding). Click any pin or card to inspect.',
    page: 'finder',
    cta: 'Open 2D/3D Hospital Tour',
  },
  {
    title: 'Step 3/5 — Interactive 2D & 3D Waiting Seat + Bed Map',
    description:
      'Preview the Waiting Hall & Pediatric/ICU floors. Try "Assign Me Best Seat" for child with parent or switch to the 3D Walkthrough view.',
    page: 'finder',
    cta: 'See Why #1 Won (Dashboard)',
  },
  {
    title: 'Step 4/5 — Explainable Decision Intelligence Hub',
    description:
      'Adjust live priority sliders (Distance, Cost, Comfort & crowding) and inspect the multi-hospital Radar trade-off chart.',
    page: 'dashboard',
    cta: 'Check Emergency Mode',
  },
  {
    title: 'Step 5/5 — One-Tap Emergency & PM-JAY Affordability',
    description:
      'Rapid access to 108/112, nearest 3 ambulance-ready 24x7 hospitals, and Maharashtra MJPJAY / PM-JAY cashless guidance.',
    page: 'emergency',
    cta: 'Finish Guided Demo',
  },
];

export function GuidedDemoOverlay() {
  const { guidedDemoStep, setGuidedDemoStep, navigate, rankedHospitals, openTourModal } = useApp();
  if (guidedDemoStep === null) return null;

  const current = DEMO_STEPS[guidedDemoStep];
  if (!current) return null;

  const handleNext = () => {
    const nextIdx = guidedDemoStep + 1;
    if (nextIdx >= DEMO_STEPS.length) {
      setGuidedDemoStep(null);
      return;
    }
    const nextStep = DEMO_STEPS[nextIdx];
    setGuidedDemoStep(nextIdx);
    navigate(nextStep.page);
    if (nextIdx === 2 && rankedHospitals[0]) {
      openTourModal(rankedHospitals[0].hospital.id);
    }
  };

  return (
    <div className="fixed bottom-20 md:bottom-6 left-4 z-50 max-w-md w-[92vw] bg-nav text-on-dark rounded-2xl border border-care-bright shadow-2xl p-4 space-y-3 no-print">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-care-bright">
          <PlayCircle className="w-4 h-4 shrink-0" />
          <span>{current.title}</span>
        </div>
        <button
          type="button"
          onClick={() => setGuidedDemoStep(null)}
          aria-label="Close guided demo"
          className="text-nav-muted hover:text-on-dark cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="text-xs text-nav-text leading-relaxed">{current.description}</p>
      <div className="flex items-center justify-between pt-1">
        <span className="text-[11px] text-nav-muted">
          {guidedDemoStep + 1} of {DEMO_STEPS.length}
        </span>
        <Button size="sm" variant="care" onClick={handleNext}>
          <span>{current.cta}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}
