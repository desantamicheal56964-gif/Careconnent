import type { Language, NeedType, TriageResult } from '../types';
import { runFallbackTriage } from './triageFallback';

export async function analyzeSymptoms(
  symptoms: string,
  language: Language,
  context: {
    ageGroup?: string;
    gender?: string;
    duration?: string;
    severity?: number;
    conditions?: string;
    pregnant?: boolean;
    medications?: string;
  }
): Promise<TriageResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch('/api/gemini/triage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symptoms, language, context }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return runFallbackTriage(symptoms, language, context);
    }
    const data = (await res.json()) as TriageResult;
    if (!data || !data.urgencyLevel || !Array.isArray(data.possibleSpecialties)) {
      return runFallbackTriage(symptoms, language, context);
    }
    return data;
  } catch {
    clearTimeout(timer);
    return runFallbackTriage(symptoms, language, context);
  }
}

export async function generateRecommendationSummary(params: {
  topHospital: {
    name: string;
    score: number;
    distanceKm: number;
    etaMinutes: number;
    waitMinutes: number;
    icuAvailable: number;
  };
  runnerUp?: { name: string; score: number };
  needType: NeedType;
  language: Language;
}): Promise<string> {
  const fallback = `${params.topHospital.name} is ranked #1 (${params.topHospital.score}/100) because it is ${params.topHospital.distanceKm.toFixed(1)} km away (~${params.topHospital.etaMinutes} min travel), has ${params.topHospital.icuAvailable} simulated ICU beds free, and an estimated ${params.topHospital.waitMinutes} min OPD wait.${params.runnerUp ? ` Next best option is ${params.runnerUp.name} (${params.runnerUp.score}/100).` : ''}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch('/api/gemini/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return fallback;
    const json = (await res.json()) as { explanation?: string };
    return json.explanation?.trim() || fallback;
  } catch {
    return fallback;
  }
}

export async function summarizeHealthRecord(params: {
  title: string;
  text?: string;
  imageBase64?: string;
  mimeType?: string;
  language: Language;
}): Promise<{
  summary: string;
  flaggedValues: Array<{ label: string; value: string; flag: 'high' | 'low' | 'normal' }>;
  disclaimer: string;
}> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch('/api/gemini/summarize-record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error('API unavailable');
    return await res.json();
  } catch {
    return {
      summary:
        'AI summarization is currently unavailable offline or without a configured key. Your document remains safely stored in your browser.',
      flaggedValues: [],
      disclaimer:
        'Automated summaries are informational only and must be reviewed by a qualified doctor.',
    };
  }
}

export async function summarizeBestTravelOption(params: {
  hospitalName: string;
  options: Array<{
    mode: string;
    label: string;
    durationMinutes: number;
    distanceKm: number;
    costLabel: string;
    isDoorToDoor?: boolean;
  }>;
  language: Language;
  mobilityNeed?: boolean;
  isPeakTraffic?: boolean;
  appointmentTime?: string;
}): Promise<string> {
  const preferred =
    (params.mobilityNeed
      ? params.options.find((o) => o.mode === 'auto' || o.mode === 'cab')
      : undefined) || params.options[0];

  if (!preferred) return '';

  const fallbackByLang: Record<Language, string> = {
    en: `${preferred.label} (~${preferred.durationMinutes} min, ${preferred.costLabel}) is your best option${
      params.mobilityNeed ? ' for door-to-door comfort' : params.isPeakTraffic ? ' in current traffic' : ''
    }.`,
    hi: `${preferred.label} (~${preferred.durationMinutes} मिनट, ${preferred.costLabel}) अभी आपके लिए सबसे सही विकल्प है।`,
    mr: `${preferred.label} (~${preferred.durationMinutes} मिनिटे, ${preferred.costLabel}) हा सध्या तुमच्यासाठी सर्वोत्तम पर्याय आहे.`,
  };
  const fallback = fallbackByLang[params.language] || fallbackByLang.en;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('/api/gemini/travel-summary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return fallback;
    const json = (await res.json()) as { summary?: string };
    return json.summary?.trim() || fallback;
  } catch {
    return fallback;
  }
}

