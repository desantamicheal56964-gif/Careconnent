import type { Language, NeedType, TriageResult, UrgencyLevel } from '../types';

interface Rule {
  keywords: RegExp;
  specialty: string;
  urgency: UrgencyLevel;
  score: number;
  needType: NeedType;
  redFlag?: string;
}

const RULES: Rule[] = [
  {
    keywords: /chest pain|heart attack|tightness in chest|छाती|सीने में दर्द|छातीत दुख|हृदय/i,
    specialty: 'Cardiology',
    urgency: 'emergency',
    score: 96,
    needType: 'Emergency',
    redFlag: 'Chest pain or pressure requires immediate emergency evaluation.',
  },
  {
    keywords: /breath|breathing|shortness of breath|asthma|सांस|श्वास|दम/i,
    specialty: 'Pulmonology',
    urgency: 'emergency',
    score: 92,
    needType: 'Emergency',
    redFlag: 'Difficulty breathing can be life-threatening.',
  },
  {
    keywords: /stroke|face droop|slurred speech|paralysis|unconscious|seizure|fits|लकवा|चक्कर|बेशुद्ध|झटका/i,
    specialty: 'Neurology',
    urgency: 'emergency',
    score: 95,
    needType: 'Emergency',
    redFlag: 'Sudden weakness, speech trouble, or unconsciousness requires urgent ER care.',
  },
  {
    keywords: /bleeding|accident|fracture|broken bone|head injury|burn|poison|रक्तस्राव|अपघात|दुखापत|फ्रैक्चर|जख्म/i,
    specialty: 'Emergency and Trauma',
    urgency: 'emergency',
    score: 90,
    needType: 'Emergency',
    redFlag: 'Severe trauma, heavy bleeding, or head injury needs immediate emergency care.',
  },
  {
    keywords: /suicid|self harm|kill myself|आत्महत्या|मरना चाहता|जगायचे नाही/i,
    specialty: 'Psychiatry',
    urgency: 'emergency',
    score: 98,
    needType: 'Emergency',
    redFlag: 'You are not alone. Please call Tele-MANAS 14416 / 1800-891-4416 or 112 right now.',
  },
  {
    keywords: /child|baby|infant|pediatric|son|daughter|kid|मुलगा|मुलगी|बाळ|बच्चा|बच्चे/i,
    specialty: 'Pediatrics',
    urgency: 'urgent',
    score: 76,
    needType: 'Emergency',
  },
  {
    keywords: /pregnan|period|maternity|labour|labor|delivery|गर्भ|गरोदर|प्रसूति/i,
    specialty: 'Gynecology and Maternity',
    urgency: 'urgent',
    score: 78,
    needType: 'Maternity',
  },
  {
    keywords: /fever|temperature|chills|dengue|malaria|ताप|बुखार|थंडी/i,
    specialty: 'General Medicine',
    urgency: 'soon',
    score: 58,
    needType: 'Planned OPD',
  },
  {
    keywords: /stomach|abdomen|vomit|diarrhea|acidity|ulcer|पोट|पेट|उल्टी|जुलाब/i,
    specialty: 'Gastroenterology',
    urgency: 'soon',
    score: 54,
    needType: 'Planned OPD',
  },
  {
    keywords: /knee|back pain|joint|shoulder|ankle|sprain|गुडघा|कंबर|पाठ|हड्डी|जोड़ों/i,
    specialty: 'Orthopedics',
    urgency: 'routine',
    score: 42,
    needType: 'Planned OPD',
  },
  {
    keywords: /eye|vision|blur|red eye|डोळे|आँख|दृष्टि/i,
    specialty: 'Ophthalmology',
    urgency: 'soon',
    score: 50,
    needType: 'Planned OPD',
  },
  {
    keywords: /ear|throat|nose|sinus|tonsil|कान|गला|नाक|घसा/i,
    specialty: 'ENT',
    urgency: 'routine',
    score: 40,
    needType: 'Planned OPD',
  },
  {
    keywords: /rash|skin|itch|allergy|त्वचा|खाज|खुजली/i,
    specialty: 'Dermatology',
    urgency: 'routine',
    score: 36,
    needType: 'Planned OPD',
  },
  {
    keywords: /tooth|dental|gum|दाता|दांत/i,
    specialty: 'Dental',
    urgency: 'routine',
    score: 35,
    needType: 'Planned OPD',
  },
  {
    keywords: /anxiet|stress|depress|panic|sleep|मानसिक|चिंता|तणाव/i,
    specialty: 'Psychiatry',
    urgency: 'soon',
    score: 52,
    needType: 'Planned OPD',
  },
];

const DISCLAIMERS: Record<Language, string> = {
  en: 'This is navigation guidance only, not a medical diagnosis or prescription. In an emergency, call 108 or 112 immediately.',
  hi: 'यह केवल स्वास्थ्य मार्गदर्शन है, चिकित्सकीय निदान या दवा की सलाह नहीं। आपात स्थिति में तुरंत 108 या 112 पर कॉल करें।',
  mr: 'ही केवळ आरोग्य मार्गदर्शन सेवा आहे, वैद्यकीय निदान किंवा औषधांचा सल्ला नाही. आणीबाणीत तात्काळ 108 किंवा 112 वर कॉल करा.',
};

export function runFallbackTriage(
  symptoms: string,
  language: Language,
  context?: { ageGroup?: string; duration?: string; severity?: number; pregnant?: boolean }
): TriageResult {
  const matched = RULES.filter((r) => r.keywords.test(symptoms));
  const isChild = /child|baby|infant|मुल|बाळ|बच्च|5 year|3 year|2 year|1 year/i.test(symptoms) || context?.ageGroup === 'Child (0-12)';
  const hasHighFever = /high fever|103|104|102|तेज बुखार|तीव्र ताप|खूप ताप/i.test(symptoms);

  let topRule = matched[0];
  let urgency: UrgencyLevel = topRule?.urgency ?? 'routine';
  let score = topRule?.score ?? 38;
  let needType: NeedType = topRule?.needType ?? 'Planned OPD';
  const redFlags: string[] = matched.map((m) => m.redFlag).filter((x): x is string => Boolean(x));

  if (isChild && hasHighFever) {
    urgency = 'urgent';
    score = Math.max(score, 82);
    needType = 'Emergency';
    redFlags.push('High fever in a young child needs prompt pediatric evaluation.');
  }
  if (context?.pregnant && /bleed|pain|fever|रक्त|दुख|दर्द/i.test(symptoms)) {
    urgency = 'emergency';
    score = Math.max(score, 90);
    needType = 'Emergency';
  }
  if ((context?.severity ?? 0) >= 8 && urgency !== 'emergency') {
    urgency = 'urgent';
    score = Math.max(score, 78);
  }

  const specialties = matched.length
    ? matched.slice(0, 3).map((m, idx) => ({
        name: m.specialty,
        confidence: Number((0.88 - idx * 0.14).toFixed(2)),
        reason: `Matched symptoms related to ${m.specialty.toLowerCase()}.`,
      }))
    : [
        {
          name: isChild ? 'Pediatrics' : 'General Medicine',
          confidence: 0.72,
          reason: 'Recommended first-contact specialist for general evaluation.',
        },
      ];

  if (isChild && !specialties.some((s) => s.name === 'Pediatrics')) {
    specialties.unshift({
      name: 'Pediatrics',
      confidence: 0.91,
      reason: 'Child patient requires pediatric assessment.',
    });
  }

  const summaries: Record<Language, string> = {
    en:
      urgency === 'emergency'
        ? `These symptoms need immediate emergency care. Please visit the nearest 24x7 emergency hospital (${specialties[0].name}) or call 108/112 right away.`
        : `Based on what you shared, consulting a ${specialties[0].name} specialist is recommended (${urgency} priority).`,
    hi:
      urgency === 'emergency'
        ? `इन लक्षणों के लिए तुरंत आपातकालीन देखभाल की आवश्यकता है। कृपया नजदीकी 24x7 अस्पताल (${specialties[0].name}) जाएं या 108/112 पर कॉल करें।`
        : `आपके लक्षणों के आधार पर ${specialties[0].name} विशेषज्ञ से परामर्श करना उचित रहेगा (${urgency})।`,
    mr:
      urgency === 'emergency'
        ? `या लक्षणांसाठी तात्काळ आणीबाणीची मदत आवश्यक आहे. कृपया जवळच्या 24x7 रुग्णालयात (${specialties[0].name}) जा किंवा 108/112 वर कॉल करा।`
        : `तुम्ही दिलेल्या लक्षणांनुसार ${specialties[0].name} तज्ञांचा सल्ला घेणे योग्य ठरेल.`,
  };

  const selfCare: Record<Language, string[]> = {
    en:
      urgency === 'emergency'
        ? []
        : [
            'Stay hydrated with clean water or ORS sips if tolerated.',
            'Rest in a comfortable, well-ventilated room and monitor temperature/symptoms.',
          ],
    hi:
      urgency === 'emergency'
        ? []
        : ['पर्याप्त पानी या ओआरएस लें और आराम करें।', 'लक्षणों और तापमान पर नजर रखें।'],
    mr:
      urgency === 'emergency'
        ? []
        : ['पुरेसे पाणी किंवा ओआरएस घ्या आणि विश्रांती घ्या.', 'ताप व लक्षणांची नोंद ठेवा.'],
  };

  const followUps: Record<Language, string[]> = {
    en: ['How long have these symptoms lasted?', 'Is there any difficulty breathing or drowsiness?'],
    hi: ['ये लक्षण कितने समय से हैं?', 'क्या सांस लेने में तकलीफ या अत्यधिक कमजोरी है?'],
    mr: ['ही लक्षणे किती वेळापासून आहेत?', 'श्वास घेण्यास त्रास किंवा खूप सुस्ती वाटत आहे का?'],
  };

  return {
    summary: summaries[language],
    urgencyLevel: urgency,
    urgencyScore: score,
    possibleSpecialties: specialties.slice(0, 3),
    redFlags,
    selfCareTips: selfCare[language],
    whenToSeeDoctor:
      urgency === 'emergency'
        ? 'Immediately — go to the nearest 24x7 Emergency Room or call 108.'
        : 'Within 12–24 hours, or sooner if symptoms worsen.',
    suggestedNeedType: needType,
    recommendedTests:
      urgency === 'emergency'
        ? ['Emergency triage vitals & physician assessment']
        : ['Doctor clinical exam (doctor will advise any blood/imaging tests if needed)'],
    followUpQuestions: urgency === 'emergency' ? [] : followUps[language],
    disclaimer: DISCLAIMERS[language],
    source: 'fallback',
    language,
    timestamp: new Date().toISOString(),
  };
}
