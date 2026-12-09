import type { Language } from '../types';

export const TRAVEL_COPY: Record<
  Language,
  {
    howToReach: string;
    fromOrigin: string;
    useMyLocation: string;
    finding: string;
    selectArea: string;
    pickOnMap: string;
    hideMap: string;
    dragPinHint: string;
    wheelchairMode: string;
    doorToDoorHighlight: string;
    requestVolunteerRide: string;
    leaveBy: string;
    leaveByDetail: string;
    summarizeBest: string;
    summarizing: string;
    filterAll: string;
    filterWalk: string;
    filterBike: string;
    filterAuto: string;
    filterCab: string;
    filterMetro: string;
    filterBus: string;
    fastest: string;
    cheapest: string;
    peakTraffic: string;
    estimated: string;
    showSteps: string;
    hideSteps: string;
    noMetroNearby: string;
    bookRideLabel: string;
    providerDisclaimer: string;
    openMapsTransit: string;
    loadingEstimates: string;
    offlineEstimateBanner: string;
    footerNote: string;
    busNote: string;
  }
> = {
  en: {
    howToReach: 'How to reach',
    fromOrigin: 'Starting from',
    useMyLocation: 'Use my location',
    finding: 'Locating...',
    selectArea: 'Pune area',
    pickOnMap: 'Pick on map',
    hideMap: 'Hide map picker',
    dragPinHint: 'Drag the blue marker anywhere in Pune to set your starting point.',
    wheelchairMode: 'Wheelchair / elderly friendly',
    doorToDoorHighlight: 'Auto or cab (door to door) recommended — walk-heavy routes hidden.',
    requestVolunteerRide: 'Or request a volunteer ride',
    leaveBy: 'Leave by',
    leaveByDetail: 'Includes {travel} min travel + 15 min check-in buffer for {time}',
    summarizeBest: 'Summarize my best option',
    summarizing: 'Checking...',
    filterAll: 'All',
    filterWalk: 'Walk',
    filterBike: 'Bike',
    filterAuto: 'Auto',
    filterCab: 'Cab',
    filterMetro: 'Metro',
    filterBus: 'Bus',
    fastest: 'Fastest',
    cheapest: 'Cheapest',
    peakTraffic: 'Peak traffic',
    estimated: 'Estimated',
    showSteps: 'Steps',
    hideSteps: 'Hide steps',
    noMetroNearby: 'No metro nearby for this trip.',
    bookRideLabel: 'Book ride',
    providerDisclaimer: "Opens the provider's website or app. Prices shown here are estimates.",
    openMapsTransit: 'Open in Google Maps (transit)',
    loadingEstimates: 'Calculating travel times across modes...',
    offlineEstimateBanner: "Couldn't fetch live times. Showing estimates.",
    footerNote: 'Times and prices are estimates and vary with traffic. In an emergency call 108 or 112.',
    busNote: 'Estimate only. Check the PMPML app or Google Maps for exact routes and timings.',
  },
  hi: {
    howToReach: 'कैसे पहुँचें',
    fromOrigin: 'शुरुआती स्थान',
    useMyLocation: 'मेरी लोकेशन चुनें',
    finding: 'खोज रहे हैं...',
    selectArea: 'पुणे क्षेत्र',
    pickOnMap: 'मैप पर चुनें',
    hideMap: 'मैप छुपाएं',
    dragPinHint: 'अपना शुरुआती स्थान चुनने के लिए नीले पिन को मैप पर खींचें।',
    wheelchairMode: 'व्हीलचेयर / बुज़ुर्गों के अनुकूल',
    doorToDoorHighlight: 'ऑटो या कैब (डोर-टू-डोर) सबसे उपयुक्त — ज़्यादा पैदल वाले रास्ते छुपाए गए।',
    requestVolunteerRide: 'या वॉलंटियर राइड का अनुरोध करें',
    leaveBy: 'निकलने का समय',
    leaveByDetail: '{time} के लिए {travel} मि. यात्रा + 15 मि. बफर शामिल',
    summarizeBest: 'मेरा सबसे अच्छा विकल्प बताएं',
    summarizing: 'सुझाव तैयार हो रहा है...',
    filterAll: 'सभी',
    filterWalk: 'पैदल',
    filterBike: 'बाइक',
    filterAuto: 'ऑटो',
    filterCab: 'कैब',
    filterMetro: 'मेट्रो',
    filterBus: 'बस',
    fastest: 'सबसे तेज़',
    cheapest: 'सबसे सस्ता',
    peakTraffic: 'भीड़भाड़ समय',
    estimated: 'अनुमानित',
    showSteps: 'रास्ते के चरण',
    hideSteps: 'चरण छुपाएं',
    noMetroNearby: 'इस यात्रा के लिए पास में मेट्रो उपलब्ध नहीं है।',
    bookRideLabel: 'राइड बुक करें',
    providerDisclaimer: 'यह प्रदाता की वेबसाइट या ऐप खोलता है। यहाँ दिखाए गए किराए अनुमानित हैं।',
    openMapsTransit: 'Google Maps (ट्रांज़िट) में खोलें',
    loadingEstimates: 'सभी साधनों का यात्रा समय निकाला जा रहा है...',
    offlineEstimateBanner: 'लाइव समय नहीं मिल सका। अनुमानित समय दिखाया जा रहा है।',
    footerNote: 'समय और किराया अनुमानित हैं और ट्रैफ़िक के अनुसार बदलते हैं। आपात स्थिति में 108 या 112 पर कॉल करें।',
    busNote: 'केवल अनुमान। सटीक बस रूट व समय के लिए PMPML ऐप या Google Maps देखें।',
  },
  mr: {
    howToReach: 'कसे पोहोचावे',
    fromOrigin: 'प्रवासाची सुरुवात',
    useMyLocation: 'माझे ठिकाण वापरा',
    finding: 'शोधत आहे...',
    selectArea: 'पुणे भाग',
    pickOnMap: 'नकाशावर निवडा',
    hideMap: 'नकाशा लपवा',
    dragPinHint: 'सुरुवातीचे ठिकाण ठरवण्यासाठी निळी खूण नकाशावर हलवा.',
    wheelchairMode: 'व्हीलचेअर / ज्येष्ठ नागरिक अनुकूल',
    doorToDoorHighlight: 'ऑटो किंवा कॅब (थेट प्रवेशद्वारापर्यंत) योग्य — जास्त चालण्याचे मार्ग लपवले आहेत.',
    requestVolunteerRide: 'किंवा स्वयंसेवक राइडची विनंती करा',
    leaveBy: 'निघण्याची वेळ',
    leaveByDetail: '{time} च्या भेटीसाठी {travel} मि. प्रवास + 15 मि. अतिरिक्त वेळ',
    summarizeBest: 'माझा सर्वोत्तम पर्याय सुचवा',
    summarizing: 'तयार करत आहे...',
    filterAll: 'सर्व',
    filterWalk: 'पायी',
    filterBike: 'दुचाकी',
    filterAuto: 'ऑटो',
    filterCab: 'कॅब',
    filterMetro: 'मेट्रो',
    filterBus: 'बस',
    fastest: 'सर्वात जलद',
    cheapest: 'सर्वात स्वस्त',
    peakTraffic: 'गर्दीची वेळ',
    estimated: 'अंदाजे',
    showSteps: 'टप्पे पहा',
    hideSteps: 'टप्पे लपवा',
    noMetroNearby: 'या प्रवासासाठी जवळ मेट्रो स्थानक नाही.',
    bookRideLabel: 'राइड बुक करा',
    providerDisclaimer: 'हे सेवा प्रदात्याचे संकेतस्थळ किंवा ॲप उघडते. येथे दिलेले दर अंदाजे आहेत.',
    openMapsTransit: 'Google Maps (ट्रान्झिट) मध्ये उघडा',
    loadingEstimates: 'प्रवासाचे सर्व पर्याय मोजत आहे...',
    offlineEstimateBanner: 'थेट वेळ मिळू शकली नाही. अंदाजे वेळ दाखवत आहे.',
    footerNote: 'वेळ आणि दर अंदाजे असून वाहतुकीनुसार बदलू शकतात. आणीबाणीत 108 किंवा 112 वर कॉल करा.',
    busNote: 'फक्त अंदाज. अचूक बस क्रमांक आणि वेळेसाठी PMPML ॲप किंवा Google Maps पहा.',
  },
};
