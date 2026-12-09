import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, BarChart3, ShieldCheck, Sliders, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { RankingWeights } from '../types';
import { generateRecommendationSummary } from '../lib/gemini';
import { Button, Card, MatchScoreRing } from '../components/ui/Primitives';

const SLIDER_FIELDS: Array<{ key: keyof RankingWeights; label: string }> = [
  { key: 'distance', label: 'Close Distance & Travel Time' },
  { key: 'specialty', label: 'Right Doctor Department' },
  { key: 'emergency', label: '24-Hour Emergency Care' },
  { key: 'rating', label: 'Patient Ratings' },
  { key: 'waitTime', label: 'Short Waiting Time' },
  { key: 'cost', label: 'Affordable Fees' },
  { key: 'beds', label: 'Available Beds & ICU' },
  { key: 'scheme', label: 'Free Govt Schemes / Insurance' },
  { key: 'accessibility', label: 'Wheelchair Access' },
  { key: 'comfort', label: 'Quiet Waiting Area' },
];

export function DashboardPage({ onOpenBooking }: { onOpenBooking: (hospitalId: string) => void }) {
  const {
    rankedHospitals,
    hospitals,
    weights,
    setWeights,
    filters,
    language,
    surgeMode,
    setSurgeMode,
    userLocation,
    navigate,
  } = useApp();

  const [tab, setTab] = useState<'decision' | 'city'>('decision');
  const [aiNarrative, setAiNarrative] = useState<string>('');
  const [narrativeLoading, setNarrativeLoading] = useState(false);

  const eligible = useMemo(() => rankedHospitals.filter((r) => !r.excluded), [rankedHospitals]);
  const top1 = eligible[0];
  const top3 = eligible.slice(0, 3);

  // Build Radar data comparing Top 3 hospitals across 5 core axes
  const radarData = useMemo(() => {
    if (top3.length === 0) return [];
    const axes: Array<{ key: keyof RankingWeights; axis: string }> = [
      { key: 'distance', axis: 'Nearby' },
      { key: 'emergency', axis: 'Emergency' },
      { key: 'rating', axis: 'Ratings' },
      { key: 'cost', axis: 'Affordable' },
      { key: 'comfort', axis: 'Comfort' },
    ];
    return axes.map(({ key, axis }) => {
      const row: Record<string, string | number> = { axis };
      top3.forEach((item, idx) => {
        const entry = item.breakdown.find((b) => b.key === key);
        row[`h${idx}`] = entry?.rawScore ?? 50;
      });
      return row;
    });
  }, [top3]);

  // Time-to-Care comparison bar data
  const timeToCareData = useMemo(
    () =>
      top3.map((item) => ({
        name: item.hospital.name.slice(0, 18),
        Travel: item.hospital.etaMinutes ?? 15,
        Wait: item.hospital.averageOpdWaitMinutes,
      })),
    [top3]
  );

  // City Impact Aggregates
  const cityMetrics = useMemo(() => {
    const byType = { Government: 0, Private: 0, 'Trust/Charitable': 0 };
    let totalIcuFree = 0;
    let totalIcu = 0;
    let nearbyAffordable = 0;
    let nearbyTotal = 0;

    for (const h of hospitals) {
      byType[h.type]++;
      totalIcuFree += h.beds.icuAvailable;
      totalIcu += h.beds.icuTotal;
      const rItem = rankedHospitals.find((r) => r.hospital.id === h.id);
      if ((rItem?.hospital.distanceKm ?? 99) <= 10) {
        nearbyTotal++;
        if (h.type === 'Government' || h.type === 'Trust/Charitable') nearbyAffordable++;
      }
    }

    const equityPct = nearbyTotal > 0 ? Math.round((nearbyAffordable / nearbyTotal) * 100) : 0;
    const typeChart = Object.entries(byType).map(([type, count]) => ({ type, count }));
    return { totalIcuFree, totalIcu, equityPct, nearbyAffordable, nearbyTotal, typeChart };
  }, [hospitals, rankedHospitals]);

  const handleExplainTop = async () => {
    if (!top1) return;
    setNarrativeLoading(true);
    const text = await generateRecommendationSummary({
      topHospital: {
        name: top1.hospital.name,
        score: top1.score,
        distanceKm: top1.hospital.distanceKm ?? 3,
        etaMinutes: top1.hospital.etaMinutes ?? 12,
        waitMinutes: top1.hospital.averageOpdWaitMinutes,
        icuAvailable: top1.hospital.beds.icuAvailable,
      },
      runnerUp: top3[1] ? { name: top3[1].hospital.name, score: top3[1].score } : undefined,
      needType: filters.needType,
      language,
    });
    setAiNarrative(text);
    setNarrativeLoading(false);
  };

  useEffect(() => {
    if (top1 && !aiNarrative) {
      handleExplainTop();
    }
  }, [top1?.hospital.id]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-strong tracking-tight">Compare Hospitals & Pune Overview</h1>
          <p className="text-sm text-muted mt-0.5">
            See why your top hospital fits best from {userLocation.areaName}, or adjust what matters most to you
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-surface border border-borderSoft rounded-xl p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('decision')}
              className={`px-3.5 py-1.5 rounded-lg cursor-pointer ${
                tab === 'decision' ? 'bg-nav text-on-dark' : 'text-body hover:bg-pageAlt'
              }`}
            >
              Why #1 Fits Best
            </button>
            <button
              type="button"
              onClick={() => setTab('city')}
              className={`px-3.5 py-1.5 rounded-lg cursor-pointer ${
                tab === 'city' ? 'bg-nav text-on-dark' : 'text-body hover:bg-pageAlt'
              }`}
            >
              Pune Overview
            </button>
          </div>

          <Button size="sm" variant={surgeMode ? 'warning' : 'secondary'} onClick={() => setSurgeMode(!surgeMode)}>
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{surgeMode ? 'Busy Hours ON' : 'Test Busy Hours'}</span>
          </Button>
        </div>
      </div>

      {tab === 'decision' && top1 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Top Match & Plain-English Summary + Weight Sliders */}
          <div className="lg:col-span-5 space-y-5">
            <Card highlighted className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-care">#1 Best Match</span>
                  <h2 className="text-lg font-bold text-strong mt-1">{top1.hospital.name}</h2>
                  <p className="text-xs text-muted">{top1.hospital.area} · {top1.hospital.type}</p>
                </div>
                <MatchScoreRing score={top1.score} size={64} />
              </div>

              <div className="pt-3 border-t border-borderSoft text-xs text-body space-y-2">
                <div className="flex items-center justify-between font-semibold text-strong">
                  <span className="flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-info" /> In Simple Words</span>
                  <button
                    type="button"
                    onClick={handleExplainTop}
                    className="text-info hover:underline font-medium cursor-pointer"
                  >
                    {narrativeLoading ? 'Updating...' : 'Refresh'}
                  </button>
                </div>
                <p className="leading-relaxed">{aiNarrative || top1.reasons.join(' · ')}</p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button size="sm" variant="care" onClick={() => onOpenBooking(top1.hospital.id)}>
                  Book Visit
                </Button>
                <Button size="sm" variant="secondary" onClick={() => navigate('detail', { hospitalId: top1.hospital.id })}>
                  View Details
                </Button>
              </div>
            </Card>

            {/* Interactive Weight Sliders */}
            <Card className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-strong flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-info" /> What Matters Most to You?
                </h3>
                <span className="text-xs text-muted">10 factors</span>
              </div>
              <div className="space-y-2.5 text-xs">
                {SLIDER_FIELDS.map(({ key, label }) => (
                  <div key={key}>
                    <div className="flex justify-between font-medium text-strong mb-0.5">
                      <span>{label}</span>
                      <span className="tabular-nums text-info font-bold">{weights[key]}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      value={weights[key]}
                      onChange={(e) =>
                        setWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                      }
                      className="w-full accent-care"
                    />
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Right: Charts */}
          <div className="lg:col-span-7 space-y-5">
            <Card className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-strong flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-care" /> Why {top1.hospital.name} Scored High
                </h3>
                <span className="text-xs text-muted">Points out of 100</span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={top1.breakdown.slice(0, 7)} layout="vertical" margin={{ left: 20, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" />
                    <XAxis type="number" domain={[0, 35]} tick={{ fontSize: 11 }} />
                    <YAxis dataKey="label" type="category" width={155} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="contribution" name="Points" fill="var(--care)" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Card className="p-5 space-y-2">
                <h3 className="font-bold text-xs text-strong">Top 3 Hospitals Compared</h3>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="var(--border-soft)" />
                      <PolarAngleAxis dataKey="axis" tick={{ fontSize: 10 }} />
                      <PolarRadiusAxis domain={[0, 100]} tick={false} />
                      {top3[0] && (
                        <Radar name={top3[0].hospital.name.slice(0, 16)} dataKey="h0" stroke="var(--care)" fill="var(--care-bright)" fillOpacity={0.28} />
                      )}
                      {top3[1] && (
                        <Radar name={top3[1].hospital.name.slice(0, 16)} dataKey="h1" stroke="var(--info)" fill="var(--info)" fillOpacity={0.2} />
                      )}
                      {top3[2] && (
                        <Radar name={top3[2].hospital.name.slice(0, 16)} dataKey="h2" stroke="var(--nav-bg)" fill="var(--nav-bg)" fillOpacity={0.12} />
                      )}
                      <Tooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-5 space-y-2">
                <h3 className="font-bold text-xs text-strong">Travel + Wait Time (minutes)</h3>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={timeToCareData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="Travel" stackId="a" fill="var(--info)" name="Drive Time (min)" />
                      <Bar dataKey="Wait" stackId="a" fill="var(--care)" name="Wait Time (min)" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </div>
        </div>
      ) : (
        /* Part B: City Overview */
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-5 space-y-1">
              <div className="text-xs text-muted">Estimated ICU Beds Free</div>
              <div className="text-2xl font-bold text-care tabular-nums">
                {cityMetrics.totalIcuFree} / {cityMetrics.totalIcu}
              </div>
              <div className="text-xs text-muted">Sample estimate across Pune</div>
            </Card>
            <Card className="p-5 space-y-1">
              <div className="text-xs text-muted flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-care" /> Affordable Options Within 10 km
              </div>
              <div className="text-2xl font-bold text-strong tabular-nums">{cityMetrics.equityPct}%</div>
              <div className="text-xs text-muted">
                {cityMetrics.nearbyAffordable} of {cityMetrics.nearbyTotal} nearby are Govt or Trust
              </div>
            </Card>
            <Card className="p-5 space-y-1">
              <div className="text-xs text-muted flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-info" /> Hospitals Listed
              </div>
              <div className="text-2xl font-bold text-strong tabular-nums">{hospitals.length}</div>
              <div className="text-xs text-care font-medium">Pune, Pimpri-Chinchwad & suburbs</div>
            </Card>
          </div>

          <Card className="p-6 space-y-3">
            <h2 className="font-bold text-base text-strong">Hospitals by Type in Pune</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cityMetrics.typeChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" />
                  <XAxis dataKey="type" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="var(--info)" radius={[8, 8, 0, 0]} name="Hospitals" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
