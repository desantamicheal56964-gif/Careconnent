import { useEffect, useState } from 'react';
import { Award, Baby, Brain, Check, Pill, Plus, Trash2, Wind } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button, Card, TagBadge } from '../components/ui/Primitives';

const VACCINES = [
  { age: 'At Birth', name: 'BCG, OPV-0, Hepatitis B' },
  { age: '6 Weeks', name: 'OPV-1, Pentavalent-1, Rotavirus-1, PCV-1' },
  { age: '10 Weeks', name: 'OPV-2, Pentavalent-2, Rotavirus-2' },
  { age: '14 Weeks', name: 'OPV-3, Pentavalent-3, IPV-2, PCV-2' },
  { age: '9 Months', name: 'MR-1 (Measles-Rubella), Vitamin A, PCV Booster' },
  { age: '16–24 Months', name: 'DPT Booster-1, MR-2, OPV Booster' },
];

const BADGE_CATALOG = [
  { id: 'first-visit', title: 'SwasthPune Explorer', desc: 'Started proactive care navigation in Pune' },
  { id: 'smart-planner', title: 'Smart Queue Planner', desc: 'Booked an appointment & QR slot pass' },
  { id: 'organized-patient', title: 'Organized Patient', desc: 'Saved health records in your Vault' },
  { id: 'community-donor', title: 'Community Lifesaver', desc: 'Registered as a Pune volunteer donor' },
];

export function WellnessExtrasPage() {
  const {
    medReminders,
    setMedReminders,
    seniorMode,
    setSeniorMode,
    earnedBadges,
    unlockBadge,
  } = useApp();

  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medTime, setMedTime] = useState('09:00');
  const [checkedVaccines, setCheckedVaccines] = useState<string[]>(['At Birth']);
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'Inhale (4s)' | 'Hold (7s)' | 'Exhale (8s)'>('Inhale (4s)');

  useEffect(() => {
    if (!breathingActive) return;
    const phases: Array<'Inhale (4s)' | 'Hold (7s)' | 'Exhale (8s)'> = ['Inhale (4s)', 'Hold (7s)', 'Exhale (8s)'];
    let i = 0;
    const id = setInterval(() => {
      i = (i + 1) % phases.length;
      setBreathPhase(phases[i]);
    }, 4500);
    return () => clearInterval(id);
  }, [breathingActive]);

  const handleAddMed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;
    setMedReminders((prev) => [
      ...prev,
      {
        id: `m_${Date.now()}`,
        medicineName: medName.trim(),
        dosageNote: medDose.trim() || 'As prescribed',
        time: medTime,
        takenToday: false,
      },
    ]);
    setMedName('');
    setMedDose('');
    unlockBadge('organized-patient');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-strong tracking-tight">Daily Wellness & Medicine Reminders</h1>
          <p className="text-sm text-muted mt-0.5">
            Track daily medicines, child vaccines, calm breathing exercises, and health badges.
          </p>
        </div>
        <Button
          size="sm"
          variant={seniorMode ? 'care' : 'secondary'}
          onClick={() => setSeniorMode(!seniorMode)}
        >
          Large Text Mode: {seniorMode ? 'ON' : 'OFF'}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Medicine Reminders */}
        <Card className="lg:col-span-6 p-5 space-y-4 text-xs">
          <h2 className="font-bold text-base text-strong flex items-center gap-2">
            <Pill className="w-5 h-5 text-care" /> Medicine Reminders (Local Tracker)
          </h2>

          <div className="space-y-2">
            {medReminders.map((m) => (
              <div
                key={m.id}
                className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                  m.takenToday ? 'bg-care-light/40 border-care-border' : 'bg-surfaceSoft border-borderSoft'
                }`}
              >
                <div>
                  <div className="font-bold text-sm text-strong">{m.medicineName}</div>
                  <div className="text-muted">{m.time} · {m.dosageNote}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant={m.takenToday ? 'care' : 'secondary'}
                    onClick={() =>
                      setMedReminders((prev) =>
                        prev.map((x) => (x.id === m.id ? { ...x, takenToday: !x.takenToday } : x))
                      )
                    }
                  >
                    <Check className="w-3.5 h-3.5" /> {m.takenToday ? 'Taken' : 'Mark Taken'}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setMedReminders((prev) => prev.filter((x) => x.id !== m.id))}
                    className="text-muted hover:text-emergency cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddMed} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-borderSoft">
            <input
              type="text"
              value={medName}
              onChange={(e) => setMedName(e.target.value)}
              placeholder="Medicine name"
              className="px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            />
            <input
              type="text"
              value={medDose}
              onChange={(e) => setMedDose(e.target.value)}
              placeholder="Dosage note"
              className="px-3 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
            />
            <div className="flex gap-1.5">
              <input
                type="time"
                value={medTime}
                onChange={(e) => setMedTime(e.target.value)}
                className="flex-1 px-2 py-2 rounded-xl bg-surfaceSoft border border-borderSoft text-strong"
              />
              <Button type="submit" size="sm" variant="care">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </form>
        </Card>

        {/* Women & Child UIP Vaccines */}
        <Card className="lg:col-span-6 p-5 space-y-3 text-xs">
          <h2 className="font-bold text-base text-strong flex items-center gap-2">
            <Baby className="w-5 h-5 text-info" /> Child Immunization Checklist (India UIP)
          </h2>
          <div className="space-y-2">
            {VACCINES.map((v) => {
              const checked = checkedVaccines.includes(v.age);
              return (
                <label
                  key={v.age}
                  className="flex items-start gap-2.5 p-2.5 rounded-xl bg-surfaceSoft border border-borderSoft cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setCheckedVaccines((prev) =>
                        checked ? prev.filter((x) => x !== v.age) : [...prev, v.age]
                      )
                    }
                    className="mt-0.5 accent-care"
                  />
                  <div>
                    <div className="font-bold text-strong">{v.age}</div>
                    <div className="text-muted">{v.name}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </Card>

        {/* Mental Wellness Breathing & Helplines */}
        <Card className="lg:col-span-6 p-5 space-y-4 text-xs">
          <h2 className="font-bold text-base text-strong flex items-center gap-2">
            <Brain className="w-5 h-5 text-info" /> Mental Wellness & Calm Breathing (4-7-8)
          </h2>
          <div className="p-5 rounded-2xl bg-surfaceSoft border border-borderSoft text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-info-light text-info mx-auto flex items-center justify-center">
              <Wind className="w-8 h-8" />
            </div>
            <div className="text-lg font-extrabold text-strong">
              {breathingActive ? breathPhase : 'Press Start for Guided Calm Breathing'}
            </div>
            <Button variant="info" size="sm" onClick={() => setBreathingActive((v) => !v)}>
              {breathingActive ? 'Stop Session' : 'Start 4-7-8 Breathing'}
            </Button>
          </div>
          <div className="p-3 rounded-xl bg-info-light/50 border border-borderSoft space-y-1">
            <div className="font-bold text-strong">24x7 Confidential Helplines (India)</div>
            <div>• <strong>Tele-MANAS (Govt. of India):</strong> 14416 or 1800-891-4416</div>
            <div>• <strong>iCall (TISS Mumbai/Pune):</strong> 9152987821</div>
          </div>
        </Card>

        {/* Healthy Pune Badges */}
        <Card className="lg:col-span-6 p-5 space-y-3 text-xs">
          <h2 className="font-bold text-base text-strong flex items-center gap-2">
            <Award className="w-5 h-5 text-care" /> Healthy Pune Engagement Badges
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {BADGE_CATALOG.map((b) => {
              const unlocked = earnedBadges.includes(b.id);
              return (
                <div
                  key={b.id}
                  className={`p-3 rounded-xl border ${
                    unlocked ? 'bg-care-light/40 border-care-border' : 'bg-surfaceSoft border-borderSoft opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-strong">{b.title}</span>
                    <TagBadge tone={unlocked ? 'care' : 'neutral'}>{unlocked ? 'Earned' : 'Locked'}</TagBadge>
                  </div>
                  <div className="text-muted">{b.desc}</div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
