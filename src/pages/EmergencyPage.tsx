import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  HeartPulse,
  MapPin,
  Navigation,
  PhoneCall,
  Plus,
  Share2,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button, Card } from '../components/ui/Primitives';
import { buildGoogleMapsDirectionsUrl } from '../components/map/mapTokens';
import { TravelPlanner } from '../components/travel/TravelPlanner';
import { estimateQuickFastestRoadMinutes } from '../services/travel';

const FIRST_AID_CARDS = [
  {
    title: 'Chest Pain / Suspected Heart Attack',
    steps: [
      'Call 108 immediately; do not drive yourself.',
      'Have the person sit upright and rest calmly; loosen tight clothing.',
      'If prescribed previously and not allergic, chew 1 regular aspirin (300mg) unless bleeding.',
    ],
  },
  {
    title: 'Stroke (FAST Check)',
    steps: [
      'Check Face drooping, Arm weakness, Speech slurring — Time is critical.',
      'Note exact symptom start time for the ER team.',
      'Do NOT give food, water, or medicine if swallowing is affected.',
    ],
  },
  {
    title: 'Severe Bleeding / Trauma',
    steps: [
      'Apply firm, continuous direct pressure with a clean cloth or sterile gauze.',
      'Do not remove soaked cloths; add fresh layers on top.',
      'Keep the injured limb elevated if no fracture is suspected.',
    ],
  },
  {
    title: 'Choking (Adult / Child)',
    steps: [
      'Encourage forceful coughing if the person can still breathe or speak.',
      'If unable to cough/breathe, perform 5 back blows followed by 5 abdominal thrusts.',
    ],
  },
  {
    title: 'Burns (Thermal / Chemical)',
    steps: [
      'Cool under running room-temperature water for 15–20 minutes.',
      'Do NOT apply toothpaste, butter, ice, or ink.',
      'Cover loosely with clean non-fluffy cloth and seek care.',
    ],
  },
  {
    title: 'Seizures / Fits',
    steps: [
      'Clear hard objects around the person and place something soft under the head.',
      'Turn gently onto one side (recovery position) after movements slow.',
      'Never put spoons, fingers, or water in the mouth.',
    ],
  },
];

export function EmergencyPage() {
  const {
    rankedHospitals,
    userLocation,
    locateUser,
    medicalId,
    emergencyContacts,
    setEmergencyContacts,
    pushToast,
    navigate,
  } = useApp();

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [plannerHospitalId, setPlannerHospitalId] = useState<string | null>(null);

  // Nearest 5 24x7 ambulance-ready hospitals sorted by fastest road ETA
  const nearestEr = useMemo(() => {
    return [...rankedHospitals]
      .filter((r) => r.hospital.emergencyStatus === 'Confirmed 24x7' || r.hospital.ambulanceAvailable)
      .map((r) => ({
        ...r,
        fastestRoadMin: estimateQuickFastestRoadMinutes(userLocation, r.hospital),
      }))
      .sort((a, b) => a.fastestRoadMin - b.fastestRoadMin)
      .slice(0, 5);
  }, [rankedHospitals, userLocation]);

  const plannerHospital = nearestEr.find((r) => r.hospital.id === plannerHospitalId)?.hospital ?? null;

  const speakCard = (title: string, steps: string[]) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(`${title}. ${steps.join('. ')}`));
  };

  const shareEmergencyLocation = async () => {
    const msg = `EMERGENCY SOS from ${medicalId.fullName}: Need medical help near ${userLocation.areaName}. Maps: https://maps.google.com/?q=${userLocation.lat},${userLocation.lng}`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(msg);
    }
    pushToast({
      title: 'Emergency Location Copied',
      description: 'Share via WhatsApp or SMS with family / ambulance.',
      tone: 'emergency',
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* High-Contrast Red Emergency Header */}
      <div className="p-6 rounded-2xl bg-emergency text-on-dark shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider bg-emergency-dark px-3 py-1 rounded-lg">
              <AlertOctagon className="w-4 h-4" /> Pune Emergency Help
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-on-dark tracking-tight">
              Need Urgent Help? Call 108 or Go to the Nearest ER
            </h1>
            <p className="text-xs sm:text-sm opacity-90">
              Your area: <strong>{userLocation.areaName}</strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <a
              href="tel:108"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-surface text-emergency font-extrabold text-base shadow-lg hover:opacity-95"
            >
              <PhoneCall className="w-5 h-5" /> Call 108 Ambulance
            </a>
            <a
              href="tel:112"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-nav text-on-dark font-bold text-sm"
            >
              Call 112 Help
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-on-dark/20 text-xs">
          <Button size="sm" variant="secondary" onClick={locateUser}>
            <MapPin className="w-3.5 h-3.5 text-emergency" /> Update My Location
          </Button>
          <Button size="sm" variant="secondary" onClick={shareEmergencyLocation}>
            <Share2 className="w-3.5 h-3.5 text-info" /> Copy Location Message
          </Button>
          {nearestEr[0] && (
            <a
              href={buildGoogleMapsDirectionsUrl(
                nearestEr[0].hospital.lat,
                nearestEr[0].hospital.lng,
                nearestEr[0].hospital.name
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-care text-on-dark font-bold"
            >
              <Navigation className="w-3.5 h-3.5" /> Fastest Road Route ({nearestEr[0].fastestRoadMin} min)
            </a>
          )}
        </div>
      </div>

      {/* Nearest Emergency Hospitals with Fastest Road ETA + Call/Directions + Travel Planner */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-strong">Nearest 24-Hour Emergency Hospitals (Fastest Road ETA)</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {nearestEr.map((item, idx) => {
            const expanded = plannerHospitalId === item.hospital.id;
            return (
              <Card key={item.hospital.id} className="p-5 border-emergency-border space-y-3">
                <div className="space-y-1">
                  <span className="text-xs font-bold text-emergency tabular-nums">
                    #{idx + 1} Nearest · ~{item.fastestRoadMin} min fastest road
                  </span>
                  <h3 className="font-bold text-base text-strong">{item.hospital.name}</h3>
                  <p className="text-xs text-muted">{item.hospital.area} · {item.hospital.distanceKm} km</p>
                </div>
                <div className="text-xs text-body">
                  ICU Beds (est.): <strong className="text-care">{item.hospital.beds.icuAvailable}</strong> · {item.hospital.traumaLevel}
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={buildGoogleMapsDirectionsUrl(item.hospital.lat, item.hospital.lng, item.hospital.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emergency text-on-dark text-xs font-bold"
                  >
                    <Navigation className="w-3.5 h-3.5" /> Directions
                  </a>
                  {item.hospital.phone && (
                    <a
                      href={`tel:${item.hospital.phone}`}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-borderSoft text-xs font-semibold text-strong"
                    >
                      <PhoneCall className="w-3.5 h-3.5 text-care" /> Call
                    </a>
                  )}
                  <Button
                    size="sm"
                    variant={expanded ? 'info' : 'secondary'}
                    onClick={() => setPlannerHospitalId(expanded ? null : item.hospital.id)}
                  >
                    {expanded ? 'Hide Modes' : 'All Modes'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>

        {plannerHospital && (
          <TravelPlanner hospital={plannerHospital} compact />
        )}
      </div>

      {/* First Aid Guidance + Medical ID & Contacts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-3">
          <h2 className="text-lg font-bold text-strong">First-Aid Quick Steps (Tap Speaker to Listen)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {FIRST_AID_CARDS.map((card) => (
              <Card key={card.title} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-sm text-strong">{card.title}</h3>
                  <button
                    type="button"
                    onClick={() => speakCard(card.title, card.steps)}
                    title="Read aloud"
                    className="p-1.5 rounded-lg bg-surfaceSoft hover:bg-pageAlt text-info cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <ul className="list-disc pl-4 text-xs text-body space-y-1">
                  {card.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <Card className="p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-strong flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4 text-emergency" /> Patient Medical ID
              </span>
              <button
                type="button"
                onClick={() => navigate('records')}
                className="text-info hover:underline font-semibold cursor-pointer"
              >
                Edit
              </button>
            </div>
            <div><strong>Name:</strong> {medicalId.fullName}</div>
            <div><strong>Blood Group:</strong> <span className="text-emergency font-bold">{medicalId.bloodGroup}</span></div>
            <div><strong>Allergies:</strong> {medicalId.allergies}</div>
            <div><strong>Conditions:</strong> {medicalId.conditions}</div>
          </Card>

          <Card className="p-4 space-y-3 text-xs">
            <div className="font-bold text-sm text-strong">Emergency Contacts</div>
            <div className="space-y-2">
              {emergencyContacts.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surfaceSoft border border-borderSoft">
                  <div>
                    <div className="font-bold text-strong">{c.name}</div>
                    <div className="text-muted">{c.phone}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`sms:${c.phone}?body=${encodeURIComponent(`SOS near ${userLocation.areaName} Pune`)}`}
                      className="px-2 py-1 rounded bg-emergency text-on-dark font-semibold"
                    >
                      Notify
                    </a>
                    <button
                      type="button"
                      onClick={() => setEmergencyContacts((p) => p.filter((x) => x.id !== c.id))}
                      className="text-muted hover:text-emergency cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Name"
                className="w-1/2 px-2 py-1.5 rounded-lg bg-surfaceSoft border border-borderSoft"
              />
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone"
                className="w-1/2 px-2 py-1.5 rounded-lg bg-surfaceSoft border border-borderSoft"
              />
              <Button
                size="sm"
                variant="care"
                onClick={() => {
                  if (!newName.trim() || !newPhone.trim()) return;
                  setEmergencyContacts((p) => [
                    ...p,
                    { id: `ec_${Date.now()}`, name: newName.trim(), relation: 'Family', phone: newPhone.trim() },
                  ]);
                  setNewName('');
                  setNewPhone('');
                }}
              >
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
