import { useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Clock,
  Mic,
  Navigation,
  PhoneCall,
  Printer,
  Send,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { analyzeSymptoms } from '../../lib/gemini';
import type { Hospital, NeedType, RankedHospital, TriageResult, UrgencyLevel } from '../../types';
import { Button, Card } from '../ui/Primitives';
import { TravelPlanner } from '../travel/TravelPlanner';

export interface CareBotPlanRouteAction {
  type: 'plan_route';
  params: {
    hospitalId: string;
  };
}

const QUICK_SYMPTOMS = [
  'My 5-year-old son has high fever (103°F) since last night',
  'How do I reach Sanjeevani Hospital?',
  'How do I reach Ruby Hall Clinic?',
  'माझ्या ५ वर्षांच्या मुलाला रात्रीपासून खूप ताप आहे',
  'Chest tightness and shortness of breath while walking',
  'Sudden knee swelling and pain after twisting leg',
];

function matchRouteIntentHospital(
  query: string,
  hospitals: Hospital[],
  rankedHospitals: RankedHospital[]
): Hospital | null {
  const lower = query.toLowerCase().trim();
  const isRouteAsk =
    /(how\s+(?:do\s+i\s+|can\s+i\s+|to\s+)?(?:reach|get\s+to|go\s+to|travel\s+to)|directions?\s+to|route\s+to|metro\s+to|bus\s+to|कैसे\s+जा|कसे\s+जायचे|कसे\s+पोहोचावे)/i.test(
      lower
    );
  if (!isRouteAsk) return null;

  const cleanedTarget = lower
    .replace(
      /(?:how\s+(?:do\s+i\s+|can\s+i\s+|to\s+)?(?:reach|get\s+to|go\s+to|travel\s+to)|directions?\s+to|route\s+to|metro\s+to|bus\s+to|कैसे\s+जा(?:एं|ऊं)|कसे\s+जायचे|कसे\s+पोहोचावे)/gi,
      ''
    )
    .replace(/[?.!,]/g, '')
    .trim();

  if (cleanedTarget.length >= 3) {
    const exactOrSub = hospitals.find((h) => h.name.toLowerCase().includes(cleanedTarget));
    if (exactOrSub) return exactOrSub;

    const tokens = cleanedTarget
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !['hospital', 'clinic', 'pune', 'the', 'near'].includes(w));
    if (tokens.length > 0) {
      let best: Hospital | null = null;
      let bestHits = 0;
      for (const h of hospitals) {
        const hay = `${h.name} ${h.area}`.toLowerCase();
        const hits = tokens.filter((t) => hay.includes(t)).length;
        if (hits > bestHits) {
          bestHits = hits;
          best = h;
        }
      }
      if (best) return best;
    }
  }

  return rankedHospitals[0]?.hospital ?? hospitals[0] ?? null;
}

function UrgencyMeter({ level, score }: { level: UrgencyLevel; score: number }) {
  const color =
    level === 'emergency'
      ? 'var(--emergency)'
      : level === 'urgent'
      ? 'var(--urgent-orange)'
      : level === 'soon'
      ? 'var(--warning)'
      : 'var(--care)';

  return (
    <div className="p-3.5 rounded-xl bg-surfaceSoft border border-borderSoft space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-strong uppercase tracking-wide">Urgency Meter</span>
        <span className="font-extrabold uppercase" style={{ color }}>
          {level} ({score}/100)
        </span>
      </div>
      <div className="w-full h-3 rounded-full bg-pageAlt overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${Math.max(8, score)}%`, backgroundColor: color }}
        />
      </div>
      <div className="flex justify-between text-[10px] text-muted">
        <span>Self-Care</span>
        <span>Routine</span>
        <span>Soon</span>
        <span>Urgent</span>
        <span>Emergency</span>
      </div>
    </div>
  );
}

export function AiHealthGuide({ compact = false, onCloseCompact }: { compact?: boolean; onCloseCompact?: () => void }) {
  const {
    language,
    hospitals,
    rankedHospitals,
    setNeedType,
    setFilters,
    navigate,
    symptomHistory,
    addSymptomHistory,
    clearSymptomHistory,
    pushToast,
  } = useApp();

  const [input, setInput] = useState('');
  const [ageGroup, setAgeGroup] = useState('Adult (18-59)');
  const [duration, setDuration] = useState('1–2 days');
  const [severity, setSeverity] = useState(5);
  const [pregnant, setPregnant] = useState(false);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [latestResult, setLatestResult] = useState<TriageResult | null>(
    symptomHistory[0]?.result ?? null
  );
  const [routeAction, setRouteAction] = useState<CareBotPlanRouteAction | null>(null);

  const routeHospital = routeAction
    ? hospitals.find((h) => h.id === routeAction.params.hospitalId) ?? null
    : null;

  const handleAnalyze = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query) return;

    const matchedHospital = matchRouteIntentHospital(query, hospitals, rankedHospitals);
    if (matchedHospital) {
      setRouteAction({
        type: 'plan_route',
        params: { hospitalId: matchedHospital.id },
      });
      if (!textOverride) setInput('');
      return;
    }

    setRouteAction(null);
    setLoading(true);
    const result = await analyzeSymptoms(query, language, {
      ageGroup,
      duration,
      severity,
      pregnant,
    });
    setLatestResult(result);
    addSymptomHistory({
      id: `sym_${Date.now()}`,
      input: query,
      context: { ageGroup, duration, severity, pregnant },
      result,
    });
    setLoading(false);
    if (!textOverride) setInput('');
  };

  const handleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      pushToast({
        title: 'Voice input unavailable',
        description: 'Your browser does not support Web Speech API; please type symptoms below.',
        tone: 'info',
      });
      return;
    }
    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = language === 'mr' ? 'mr-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || '';
      setInput(text);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = language === 'mr' ? 'mr-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    window.speechSynthesis.speak(utt);
  };

  const applyRecommendationToFinder = (res: TriageResult) => {
    const topSpec = res.possibleSpecialties[0]?.name;
    const need: NeedType = res.suggestedNeedType || (res.urgencyLevel === 'emergency' ? 'Emergency' : 'Planned OPD');
    setNeedType(need);
    setFilters((prev) => ({
      ...prev,
      query: '',
      specialties: topSpec ? [topSpec] : [],
      needType: need,
      icuNeeded: res.urgencyLevel === 'emergency',
    }));
    onCloseCompact?.();
    navigate('finder');
  };

  const showMentalHelpline =
    latestResult?.possibleSpecialties.some((s) => s.name === 'Psychiatry') ||
    latestResult?.redFlags.some((f) => /tele-manas|14416/i.test(f));

  return (
    <div className={compact ? 'space-y-4' : 'max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6'}>
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-strong flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-info" /> AI Health & Symptom Navigation Guide
            </h1>
            <p className="text-xs text-muted mt-0.5">
              Powered by Gemini (server-side) + deterministic Pune clinical fallback · Speaks English, हिन्दी, मराठी
            </p>
          </div>
          {latestResult && (
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print Care Plan
            </Button>
          )}
        </div>
      )}

      <div className={`grid grid-cols-1 ${compact ? '' : 'lg:grid-cols-12'} gap-5 items-start`}>
        {/* Left: Input + Structured Context */}
        <Card className={`${compact ? '' : 'lg:col-span-6'} p-4 sm:p-5 space-y-4`}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div>
              <label className="block font-semibold text-strong mb-1">Age Group</label>
              <select
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              >
                <option>Child (0-12)</option>
                <option>Teen (13-17)</option>
                <option>Adult (18-59)</option>
                <option>Senior (60+)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-strong mb-1">Duration</label>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg bg-surfaceSoft border border-borderSoft text-strong"
              >
                <option>Just started</option>
                <option>1–2 days</option>
                <option>3–7 days</option>
                <option>Over 1 week</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-strong mb-1">Severity ({severity}/10)</label>
              <input
                type="range"
                min={1}
                max={10}
                value={severity}
                onChange={(e) => setSeverity(Number(e.target.value))}
                className="w-full accent-warning mt-1.5"
              />
            </div>
            <label className="flex items-center gap-1.5 pt-5 font-medium text-strong cursor-pointer">
              <input
                type="checkbox"
                checked={pregnant}
                onChange={(e) => setPregnant(e.target.checked)}
                className="accent-info"
              />
              <span>Pregnant</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold text-strong mb-1.5">
              Describe symptoms in English, Hindi, or Marathi
            </label>
            <div className="flex gap-2">
              <textarea
                rows={3}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder='e.g. High fever, or "How do I reach Sanjeevani Hospital?"'
                className="flex-1 p-3 rounded-xl bg-surfaceSoft border border-borderSoft text-sm text-strong focus:outline-none focus:ring-2 focus:ring-info"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5">
              <Button size="sm" variant="secondary" onClick={handleVoiceInput}>
                <Mic className={`w-3.5 h-3.5 ${listening ? 'text-emergency' : 'text-info'}`} />
                <span>{listening ? 'Listening...' : 'Speak Symptoms'}</span>
              </Button>
              <Button variant="care" disabled={loading || !input.trim()} onClick={() => handleAnalyze()}>
                <Send className="w-4 h-4" />
                <span>{loading ? 'Analyzing...' : 'Get Care Guidance'}</span>
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-muted uppercase">Quick Examples</div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SYMPTOMS.slice(0, compact ? 3 : 6).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setInput(q);
                    handleAnalyze(q);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-surfaceSoft hover:bg-info-light border border-borderSoft text-[11px] text-strong text-left cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* History Timeline */}
          {!compact && symptomHistory.length > 0 && (
            <div className="pt-3 border-t border-borderSoft space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-strong flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-info" /> Recent Checks ({symptomHistory.length})
                </span>
                <button
                  type="button"
                  onClick={clearSymptomHistory}
                  className="inline-flex items-center gap-1 text-muted hover:text-emergency cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Clear
                </button>
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {symptomHistory.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLatestResult(item.result)}
                    className="w-full text-left p-2.5 rounded-xl bg-surfaceSoft hover:bg-pageAlt border border-borderSoft text-xs cursor-pointer"
                  >
                    <div className="font-semibold text-strong truncate">{item.input}</div>
                    <div className="text-[11px] text-muted mt-0.5">
                      {item.result.urgencyLevel.toUpperCase()} · {item.result.possibleSpecialties[0]?.name}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Right: Structured Triage Guidance or Travel Route Planner */}
        <div className={`${compact ? '' : 'lg:col-span-6'} space-y-4`}>
          {routeAction?.type === 'plan_route' && routeHospital ? (
            <div className="space-y-3">
              <Card className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-strong">
                  <Navigation className="w-4 h-4 text-info" />
                  <span>
                    Route planner opened for <strong>{routeHospital.name}</strong> ({routeHospital.area})
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onCloseCompact?.();
                    navigate('detail', { hospitalId: routeHospital.id });
                  }}
                >
                  Open Hospital Page <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Card>
              <TravelPlanner hospital={routeHospital} compact />
            </div>
          ) : latestResult ? (
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-info">
                    {latestResult.source === 'gemini' ? 'Health Guidance' : 'Quick Symptom Guide'}
                  </span>
                  <span className="text-muted">·</span>
                  <span className="text-muted">{latestResult.suggestedNeedType}</span>
                </div>
                <Button size="sm" variant="ghost" onClick={() => speakText(latestResult.summary)}>
                  <Volume2 className="w-4 h-4 text-info" /> Read Aloud
                </Button>
              </div>

              <UrgencyMeter level={latestResult.urgencyLevel} score={latestResult.urgencyScore} />

              {/* Emergency Escalation */}
              {(latestResult.urgencyLevel === 'emergency' || latestResult.redFlags.length > 0) && (
                <div className="p-3.5 rounded-xl bg-emergency-light border border-emergency-border text-xs space-y-2">
                  <div className="font-bold text-emergency flex items-center gap-1.5 text-sm">
                    <AlertOctagon className="w-4 h-4" /> Warning Signs to Watch
                  </div>
                  <ul className="list-disc pl-4 text-strong space-y-0.5">
                    {latestResult.redFlags.map((rf) => (
                      <li key={rf}>{rf}</li>
                    ))}
                  </ul>
                  {latestResult.urgencyLevel === 'emergency' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <a
                        href="tel:108"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emergency text-on-dark font-bold"
                      >
                        <PhoneCall className="w-3.5 h-3.5" /> Call 108 Ambulance
                      </a>
                      <Button size="sm" variant="secondary" onClick={() => navigate('emergency')}>
                        Nearest Emergency Hospitals
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Tele-MANAS Mental Health Helpline */}
              {showMentalHelpline && (
                <div className="p-3.5 rounded-xl bg-info-light border border-borderSoft text-xs space-y-1">
                  <div className="font-bold text-strong">Free 24-Hour Support Line</div>
                  <div className="text-body">
                    Call <strong>Tele-MANAS: 14416</strong> or <strong>1800-891-4416</strong> (free, private, 24x7).
                  </div>
                </div>
              )}

              <p className="text-sm text-strong font-medium leading-relaxed">{latestResult.summary}</p>

              {/* Recommended Specialties */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-strong">Suggested Doctors</div>
                <div className="space-y-1.5">
                  {latestResult.possibleSpecialties.map((sp) => (
                    <div key={sp.name} className="p-2.5 rounded-xl bg-surfaceSoft text-xs">
                      <div className="flex justify-between font-bold text-strong">
                        <span>{sp.name}</span>
                        <span className="text-care">{Math.round(sp.confidence * 100)}% fit</span>
                      </div>
                      <div className="text-muted mt-0.5">{sp.reason}</div>
                    </div>
                  ))}
                </div>
              </div>

              {latestResult.selfCareTips.length > 0 && (
                <div className="text-xs space-y-1">
                  <div className="font-bold text-strong">Comfort & Home Tips</div>
                  <ul className="list-disc pl-4 text-body space-y-0.5">
                    {latestResult.selfCareTips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="text-xs text-muted border-t border-borderSoft pt-3">
                <strong>When to visit a doctor:</strong> {latestResult.whenToSeeDoctor}
              </div>

              <Button variant="care" className="w-full" onClick={() => applyRecommendationToFinder(latestResult)}>
                <span>See {latestResult.possibleSpecialties[0]?.name} Hospitals Near You</span>
                <ArrowRight className="w-4 h-4" />
              </Button>

              <p className="text-[11px] text-muted leading-snug">{latestResult.disclaimer}</p>
            </Card>
          ) : (
            <Card className="p-8 text-center space-y-2">
              <Sparkles className="w-8 h-8 text-info mx-auto" />
              <div className="font-bold text-strong text-base">Describe how you feel</div>
              <p className="text-xs text-muted max-w-md mx-auto">
                Get simple advice on urgency, which doctor to see, or ask &ldquo;How do I reach Sanjeevani Hospital?&rdquo; for step-by-step travel options.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
