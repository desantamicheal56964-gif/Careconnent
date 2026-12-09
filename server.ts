import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '6mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getMapsApiKey(): string {
  return process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
}

function getSupabasePublicConfig() {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  const publishableKey = (
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  return {
    configured: Boolean(url && publishableKey),
    url,
    publishableKey,
  };
}

app.get('/api/supabase/config', (_req, res) => {
  res.json(getSupabasePublicConfig());
});

const FIXED_SPECIALTIES = [
  'Emergency and Trauma',
  'General Medicine',
  'Cardiology',
  'Neurology',
  'Orthopedics',
  'Pediatrics',
  'Gynecology and Maternity',
  'Gastroenterology',
  'Pulmonology',
  'ENT',
  'Ophthalmology',
  'Dermatology',
  'Psychiatry',
  'Urology',
  'Nephrology',
  'Endocrinology',
  'Oncology',
  'Dental',
];

const TRIAGE_SYSTEM_INSTRUCTION = `You are SwasthPune AI, a compassionate, careful health-navigation assistant for people in Pune, India. You help users understand which type of medical specialist or facility they should consider and how urgent their situation might be. You are NOT a doctor, you do NOT diagnose, you do NOT prescribe medicines or dosages. Always respond in the user's selected language (English, Hindi or Marathi) using simple, kind, non-alarming language suitable for a person with no medical background. Ask at most 3 brief follow-up questions if essential information is missing, but if there are any red-flag symptoms, immediately set urgencyLevel to 'emergency' without waiting. Red flags include: chest pain or pressure, trouble breathing, signs of stroke (face drooping, arm weakness, speech difficulty), severe bleeding, loss of consciousness, seizures, severe allergic reaction, poisoning or overdose, suicidal thoughts, high fever in a baby younger than 3 months, severe abdominal pain with rigidity, pregnancy with bleeding or severe pain, head injury with vomiting or drowsiness. Return ONLY valid JSON matching the provided schema. Provide ranked possibleSpecialties from this fixed list: [${FIXED_SPECIALTIES.join(', ')}]. Include selfCareTips only for mild situations and only safe general advice (rest, hydration, when to monitor). Always include a short disclaimer that this is guidance, not a medical diagnosis, and that in an emergency they must call 108 or 112.`;

app.post('/api/gemini/triage', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({ error: 'GEMINI_NOT_CONFIGURED' });
  }

  const { symptoms, language = 'en', context = {} } = req.body ?? {};
  if (!symptoms || typeof symptoms !== 'string') {
    return res.status(400).json({ error: 'Symptoms text is required.' });
  }

  const langName = language === 'mr' ? 'Marathi (मराठी)' : language === 'hi' ? 'Hindi (हिन्दी)' : 'English';
  const prompt = `User language: ${langName}
Patient context: Age group: ${context.ageGroup || 'Not specified'}, Gender: ${context.gender || 'Not specified'}, Duration: ${context.duration || 'Not specified'}, Severity (1-10): ${context.severity ?? 'Not specified'}, Existing conditions: ${context.conditions || 'None reported'}, Pregnant: ${context.pregnant ? 'Yes' : 'No'}, Medications/Allergies: ${context.medications || 'None reported'}.
User message: "${symptoms}"`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: TRIAGE_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            urgencyLevel: {
              type: Type.STRING,
              enum: ['emergency', 'urgent', 'soon', 'routine', 'self-care'],
            },
            urgencyScore: { type: Type.INTEGER },
            possibleSpecialties: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  confidence: { type: Type.NUMBER },
                  reason: { type: Type.STRING },
                },
                required: ['name', 'confidence', 'reason'],
              },
            },
            redFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
            selfCareTips: { type: Type.ARRAY, items: { type: Type.STRING } },
            whenToSeeDoctor: { type: Type.STRING },
            suggestedNeedType: {
              type: Type.STRING,
              enum: ['Emergency', 'Planned OPD', 'Surgery', 'Maternity', 'Diagnostics', 'Checkup'],
            },
            recommendedTests: { type: Type.ARRAY, items: { type: Type.STRING } },
            followUpQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            disclaimer: { type: Type.STRING },
          },
          required: [
            'summary',
            'urgencyLevel',
            'urgencyScore',
            'possibleSpecialties',
            'redFlags',
            'selfCareTips',
            'whenToSeeDoctor',
            'suggestedNeedType',
            'recommendedTests',
            'followUpQuestions',
            'disclaimer',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({ ...parsed, source: 'gemini', language, timestamp: new Date().toISOString() });
  } catch (err: unknown) {
    console.error('Gemini triage error:', err);
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Gemini request failed',
    });
  }
});

app.post('/api/gemini/explain', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({ error: 'GEMINI_NOT_CONFIGURED' });
  }

  const { topHospital, runnerUp, needType, language = 'en' } = req.body ?? {};
  if (!topHospital) {
    return res.status(400).json({ error: 'topHospital required' });
  }

  const langName = language === 'mr' ? 'Marathi' : language === 'hi' ? 'Hindi' : 'English';
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Write 2 concise, clear sentences in ${langName} explaining why ${topHospital.name} (score ${topHospital.score}/100, ${topHospital.distanceKm} km, ${topHospital.etaMinutes} min ETA, wait ${topHospital.waitMinutes} min, ICU free ${topHospital.icuAvailable}) is recommended for ${needType}, and how it compares to ${runnerUp?.name || 'the next option'}. Keep it factual and warm.`,
    });
    return res.json({ explanation: (response.text ?? '').trim() });
  } catch (err: unknown) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to generate explanation',
    });
  }
});

app.post('/api/gemini/summarize-record', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({ error: 'GEMINI_NOT_CONFIGURED' });
  }

  const { title, text, imageBase64, mimeType, language = 'en' } = req.body ?? {};
  const langName = language === 'mr' ? 'Marathi' : language === 'hi' ? 'Hindi' : 'English';

  try {
    const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
    if (imageBase64 && mimeType && mimeType.startsWith('image/')) {
      parts.push({ inlineData: { mimeType, data: imageBase64 } });
    }
    parts.push({
      text: `Summarize this patient medical document ("${title || 'Health Record'}") in plain, gentle ${langName}. Extract key lab values or observations and flag if any look high, low, or normal. Never diagnose or prescribe. Include a clear non-diagnostic disclaimer.\n\nDocument text/notes:\n${text || 'See attached image.'}`,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            flaggedValues: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  value: { type: Type.STRING },
                  flag: { type: Type.STRING, enum: ['high', 'low', 'normal'] },
                },
                required: ['label', 'value', 'flag'],
              },
            },
            disclaimer: { type: Type.STRING },
          },
          required: ['summary', 'flaggedValues', 'disclaimer'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err: unknown) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to summarize record',
    });
  }
});

app.post('/api/gemini/travel-summary', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({ error: 'GEMINI_NOT_CONFIGURED' });
  }

  const {
    hospitalName,
    options,
    language = 'en',
    mobilityNeed = false,
    isPeakTraffic = false,
    appointmentTime,
  } = req.body ?? {};

  if (!hospitalName || !Array.isArray(options) || options.length === 0) {
    return res.status(400).json({ error: 'hospitalName and options are required.' });
  }

  const langName = language === 'mr' ? 'Marathi' : language === 'hi' ? 'Hindi' : 'English';

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Given these exact computed travel options to ${hospitalName} in Pune:
${JSON.stringify(
  options.map((o: { mode: string; label: string; durationMinutes: number; distanceKm: number; costLabel: string }) => ({
    mode: o.mode,
    label: o.label,
    durationMinutes: o.durationMinutes,
    distanceKm: o.distanceKm,
    costLabel: o.costLabel,
  }))
)}
Context: language=${langName}, mobilityNeed=${Boolean(mobilityNeed)}, peakTraffic=${Boolean(
        isPeakTraffic
      )}, appointmentTime=${appointmentTime || 'none'}.
Recommend ONE option and explain why in max 25 words in ${langName}. Use ONLY the numbers provided above; never invent times or prices. Return ONLY JSON matching {"summary": "..."}.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
          },
          required: ['summary'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({ summary: parsed.summary || '' });
  } catch (err: unknown) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to summarize travel options',
    });
  }
});

// Server-side Google Maps Platform REST proxies (prevents browser CORS trap CF1)
app.post('/api/maps/route-matrix', async (req, res) => {
  const key = getMapsApiKey();
  if (!key) return res.status(503).json({ error: 'MAPS_KEY_MISSING' });

  const { origin, destinations, travelMode = 'DRIVE' } = req.body ?? {};
  if (!origin || !Array.isArray(destinations) || destinations.length === 0) {
    return res.status(400).json({ error: 'Invalid origin/destinations' });
  }

  try {
    const response = await fetch('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'originIndex,destinationIndex,duration,distanceMeters,status,condition',
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
      body: JSON.stringify({
        origins: [
          {
            waypoint: {
              location: { latLng: { latitude: origin.lat, longitude: origin.lng } },
            },
          },
        ],
        destinations: destinations.slice(0, 15).map((d: { lat: number; lng: number }) => ({
          waypoint: {
            location: { latLng: { latitude: d.lat, longitude: d.lng } },
          },
        })),
        travelMode,
        routingPreference: travelMode === 'DRIVE' ? 'TRAFFIC_AWARE' : undefined,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json(data);
    }
    return res.json({ elements: data });
  } catch (err: unknown) {
    return res.status(502).json({ error: err instanceof Error ? err.message : 'Route matrix failed' });
  }
});

app.get('/api/maps/geocode', async (req, res) => {
  const key = getMapsApiKey();
  if (!key) return res.status(503).json({ error: 'MAPS_KEY_MISSING' });

  const { latlng, address } = req.query;
  const params = new URLSearchParams({ key });
  if (typeof latlng === 'string') params.set('latlng', latlng);
  else if (typeof address === 'string') params.set('address', address);
  else return res.status(400).json({ error: 'Provide latlng or address' });

  try {
    const response = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`);
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json(data);
    return res.json(data);
  } catch (err: unknown) {
    return res.status(502).json({ error: err instanceof Error ? err.message : 'Geocoding failed' });
  }
});

app.post('/api/maps/places-nearby', async (req, res) => {
  const key = getMapsApiKey();
  if (!key) return res.status(503).json({ error: 'MAPS_KEY_MISSING' });

  const { lat, lng, radius = 3500 } = req.body ?? {};
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'lat and lng required' });
  }

  try {
    const fieldMask = [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.location',
      'places.businessStatus',
      'places.types',
      'places.primaryType',
      'places.nationalPhoneNumber',
      'places.websiteUri',
      'places.regularOpeningHours',
      'places.rating',
      'places.userRatingCount',
      'places.googleMapsUri',
      'places.accessibilityOptions',
      'places.editorialSummary',
    ].join(',');

    const response = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': fieldMask,
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
      body: JSON.stringify({
        includedTypes: ['hospital'],
        maxResultCount: 20,
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius: Math.min(Number(radius), 10000),
          },
        },
      }),
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json(data);
    return res.json(data);
  } catch (err: unknown) {
    return res.status(502).json({ error: err instanceof Error ? err.message : 'Places search failed' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) res.sendFile(indexFile);
      else res.status(404).send('Not built');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SwasthPune server listening on http://localhost:${PORT}`);
  });
}

startServer();
