import { LanguageCode } from './types';

export interface UIStrings {
  brand: string;
  navChat: string;
  navCompare: string;
  navStudio: string;
  navMemory: string;
  newChat: string;
  languageToggleLabel: string;
  chatPlaceholder: string;
  send: string;
  sending: string;
  attachImage: string;
  listen: string;
  listeningAudio: string;
  copy: string;
  copied: string;
  conversations: string;
  noConversations: string;
  deleteChat: string;
  activeModel: string;
  memoriesActive: string;
  memoryLearned: string;
  undo: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  starterPrompts: string[];
  compareTitle: string;
  compareSubtitle: string;
  selectModels: string;
  comparePlaceholder: string;
  compareRun: string;
  comparing: string;
  synthesizeBtn: string;
  synthesizing: string;
  synthesizedTitle: string;
  markBest: string;
  bestPicked: string;
  words: string;
  studioTitle: string;
  studioSubtitle: string;
  uploadPhoto: string;
  sampleCafe: string;
  sampleDesk: string;
  tapToPoint: string;
  pointedAt: string;
  startLiveVoice: string;
  stopLiveVoice: string;
  liveConnecting: string;
  liveActive: string;
  liveSpeakHint: string;
  typedEditPlaceholder: string;
  applyEdit: string;
  applyingEdit: string;
  compareOriginal: string;
  downloadImage: string;
  resetEdits: string;
  editLayers: string;
  noEditsYet: string;
  liveTranscript: string;
  memoryTitle: string;
  memorySubtitle: string;
  addMemoryPlaceholder: string;
  addMemoryBtn: string;
  searchMemories: string;
  clearAll: string;
  noMemories: string;
  connectorsTitle: string;
  connectorsSubtitle: string;
  readyLabel: string;
  notConfiguredLabel: string;
  providerRequiresKeyTitle: string;
  providerKeyHowTo: string;
  switchToFreeModel: string;
  freeTierBadge: string;
  apiKeyRequiredBadge: string;
  categoryLabels: Record<'preference' | 'personal' | 'work' | 'language' | 'other', string>;
}

export const UI_COPY: Record<LanguageCode, UIStrings> = {
  en: {
    brand: 'SARU AI',
    navChat: 'Chat',
    navCompare: 'Compare',
    navStudio: 'Live Studio',
    navMemory: 'Memory',
    newChat: 'New Chat',
    languageToggleLabel: 'हिन्दी',
    chatPlaceholder: 'Ask SARU AI anything in English or Hindi...',
    send: 'Send',
    sending: 'Thinking...',
    attachImage: 'Attach image',
    listen: 'Listen',
    listeningAudio: 'Playing',
    copy: 'Copy',
    copied: 'Copied',
    conversations: 'Conversations',
    noConversations: 'Your saved chats will appear here.',
    deleteChat: 'Delete chat',
    activeModel: 'Model',
    memoriesActive: 'memories active',
    memoryLearned: 'Saved to memory',
    undo: 'Undo',
    welcomeTitle: 'How can I help you today?',
    welcomeSubtitle:
      'Chat in English or Hindi, remember preferences across chats, compare free-tier models, or point at any photo with Live Voice.',
    starterPrompts: [
      'Plan a 3-day budget trip to Jaipur in simple bullet points.',
      'Explain compound interest in everyday Hindi and English.',
      'Draft a polite follow-up email for a job application.',
    ],
    compareTitle: 'Compare AI Models',
    compareSubtitle:
      'Send one prompt across connected providers (Gemini, Groq, Mistral, OpenAI, Claude) and compare clarity, speed, and depth.',
    selectModels: 'Choose 2 to 4 ready models',
    comparePlaceholder: 'Enter a prompt to test across models...',
    compareRun: 'Compare Answers',
    comparing: 'Running...',
    synthesizeBtn: 'Synthesize Best Answer',
    synthesizing: 'Synthesizing...',
    synthesizedTitle: 'Combined Best Summary',
    markBest: 'Pick Best',
    bestPicked: 'Preferred',
    words: 'words',
    studioTitle: 'Live Point & Edit Studio',
    studioSubtitle:
      'Tap anywhere on a photo to point, then speak with Gemini Live API or type how to adjust that area.',
    uploadPhoto: 'Upload Photo',
    sampleCafe: 'Courtyard Cafe',
    sampleDesk: 'Studio Desk',
    tapToPoint: 'Tap anywhere on the picture to place your pointer',
    pointedAt: 'Pointed at',
    startLiveVoice: 'Start Live Voice',
    stopLiveVoice: 'End Live Voice',
    liveConnecting: 'Connecting...',
    liveActive: 'Live listening',
    liveSpeakHint: 'Point at an area and say, "Make this warmer and brighter" or "यहाँ थोड़ा नीला रंग जोड़ें"',
    typedEditPlaceholder: 'Or type what to adjust at the pointer (e.g. "Make this brighter")...',
    applyEdit: 'Apply',
    applyingEdit: 'Applying...',
    compareOriginal: 'Hold for Original',
    downloadImage: 'Download PNG',
    resetEdits: 'Clear Edits',
    editLayers: 'Applied Adjustments',
    noEditsYet: 'Point at any spot and speak or type an adjustment to preview it live.',
    liveTranscript: 'Live Conversation',
    memoryTitle: 'Personal Memory',
    memorySubtitle:
      'SARU AI remembers your preferences and context locally on your device and uses them in every conversation.',
    addMemoryPlaceholder: 'Add a memory (e.g. "I prefer short answers in Hindi" or "I live in Pune")...',
    addMemoryBtn: 'Save Memory',
    searchMemories: 'Search memories...',
    clearAll: 'Clear All',
    noMemories: 'No saved memories yet. Chat naturally or add preferences above.',
    connectorsTitle: 'Connected AI Providers',
    connectorsSubtitle:
      'All API keys remain strictly on the server in Settings > Secrets. Free-tier providers work without paid billing; other providers activate automatically once their server key is added.',
    readyLabel: 'Connected',
    notConfiguredLabel: 'API key required',
    providerRequiresKeyTitle: 'Server API key required for this provider',
    providerKeyHowTo: 'Add the secret in Settings > Secrets on the server and restart to enable this model.',
    switchToFreeModel: 'Use Free Gemini Model',
    freeTierBadge: 'Free Tier Available',
    apiKeyRequiredBadge: 'Requires API Key',
    categoryLabels: {
      preference: 'Preference',
      personal: 'Personal',
      work: 'Work',
      language: 'Language',
      other: 'Note',
    },
  },
  hi: {
    brand: 'SARU AI',
    navChat: 'चैट',
    navCompare: 'तुलना',
    navStudio: 'लाइव स्टूडियो',
    navMemory: 'मेमोरी',
    newChat: 'नई चैट',
    languageToggleLabel: 'English',
    chatPlaceholder: 'हिंदी या अंग्रेज़ी में SARU AI से कुछ भी पूछें...',
    send: 'भेजें',
    sending: 'सोच रहा है...',
    attachImage: 'फ़ोटो जोड़ें',
    listen: 'सुनें',
    listeningAudio: 'चल रहा है',
    copy: 'कॉपी',
    copied: 'कॉपी हुआ',
    conversations: 'बातचीत इतिहास',
    noConversations: 'आपकी सहेजी गई चैट यहाँ दिखेंगी।',
    deleteChat: 'चैट हटाएँ',
    activeModel: 'मॉडल',
    memoriesActive: 'मेमोरी सक्रिय',
    memoryLearned: 'मेमोरी में सहेजा गया',
    undo: 'वापस लें',
    welcomeTitle: 'आज मैं आपकी क्या मदद कर सकता हूँ?',
    welcomeSubtitle:
      'हिंदी या अंग्रेज़ी में बात करें, अपनी पसंद सहेजें, कई AI मॉडल के उत्तरों की तुलना करें, या फ़ोटो पर उंगली रखकर लाइव आवाज़ से बदलाव करें।',
    starterPrompts: [
      'जयपुर की 3 दिन की बजट यात्रा की सरल योजना बनाएँ।',
      'चक्रवृद्धि ब्याज (Compound Interest) को आसान हिंदी में समझाएँ।',
      'नौकरी के आवेदन के लिए एक विनम्र फ़ॉलो-अप ईमेल लिखें।',
    ],
    compareTitle: 'AI मॉडल तुलना',
    compareSubtitle:
      'Gemini, Groq, Mistral, OpenAI और Claude के मॉडलों को एक ही प्रश्न भेजें और उनके उत्तर, गति और स्पष्टता की तुलना करें।',
    selectModels: 'तुलना के लिए 2 से 4 सक्रिय मॉडल चुनें',
    comparePlaceholder: 'मॉडलों की तुलना करने के लिए प्रश्न लिखें...',
    compareRun: 'तुलना करें',
    comparing: 'उत्तर आ रहे हैं...',
    synthesizeBtn: 'सर्वश्रेष्ठ संयुक्त उत्तर बनाएँ',
    synthesizing: 'तैयार हो रहा है...',
    synthesizedTitle: 'संयुक्त सर्वश्रेष्ठ सारांश',
    markBest: 'सर्वश्रेष्ठ चुनें',
    bestPicked: 'चयनित',
    words: 'शब्द',
    studioTitle: 'लाइव पॉइंट एंड एडिट स्टूडियो',
    studioSubtitle:
      'तस्वीर के किसी भी हिस्से पर टैप करें, फिर Gemini Live API से बोलकर या लिखकर बदलाव बताएँ।',
    uploadPhoto: 'फ़ोटो अपलोड करें',
    sampleCafe: 'कोर्टयार्ड कैफ़े',
    sampleDesk: 'स्टूडियो डेस्क',
    tapToPoint: 'पॉइंटर रखने के लिए तस्वीर पर कहीं भी टैप करें',
    pointedAt: 'चयनित बिंदु',
    startLiveVoice: 'लाइव वॉइस शुरू करें',
    stopLiveVoice: 'लाइव वॉइस बंद करें',
    liveConnecting: 'जुड़ रहा है...',
    liveActive: 'लाइव सुन रहा है',
    liveSpeakHint: 'किसी हिस्से पर टैप करें और बोलें: "इसे थोड़ा चमकीला और गर्म रंग दें" या "Make this blue"',
    typedEditPlaceholder: 'या लिखकर बताएँ कि इस जगह क्या बदलना है...',
    applyEdit: 'लागू करें',
    applyingEdit: 'बदला जा रहा है...',
    compareOriginal: 'मूल फ़ोटो देखें',
    downloadImage: 'PNG डाउनलोड',
    resetEdits: 'सभी हटाएँ',
    editLayers: 'किए गए बदलाव',
    noEditsYet: 'किसी हिस्से पर टैप करें और बोलकर या लिखकर लाइव बदलाव देखें।',
    liveTranscript: 'लाइव बातचीत',
    memoryTitle: 'व्यक्तिगत मेमोरी',
    memorySubtitle:
      'SARU AI आपकी पसंद और जानकारी आपके डिवाइस पर सुरक्षित रखता है और हर बातचीत में उसका ध्यान रखता है।',
    addMemoryPlaceholder: 'नई मेमोरी जोड़ें (जैसे "मुझे छोटे हिंदी उत्तर पसंद हैं")...',
    addMemoryBtn: 'सहेजें',
    searchMemories: 'मेमोरी खोजें...',
    clearAll: 'सब हटाएँ',
    noMemories: 'अभी कोई मेमोरी नहीं है। सामान्य चैट करें या ऊपर से जोड़ें।',
    connectorsTitle: 'जुड़े हुए AI प्रदाता',
    connectorsSubtitle:
      'सभी API कुंजियाँ केवल सर्वर पर Settings > Secrets में सुरक्षित रहती हैं। फ़्री-टियर प्रदाता बिना पेड बिलिंग के चलते हैं; अन्य प्रदाता उनकी सर्वर कुंजी जोड़ने पर सक्रिय हो जाते हैं।',
    readyLabel: 'कनेक्टेड',
    notConfiguredLabel: 'API कुंजी आवश्यक',
    providerRequiresKeyTitle: 'इस प्रदाता के लिए सर्वर API कुंजी आवश्यक है',
    providerKeyHowTo: 'इस मॉडल को चालू करने के लिए Settings > Secrets में सर्वर कुंजी जोड़ें।',
    switchToFreeModel: 'फ़्री Gemini मॉडल चुनें',
    freeTierBadge: 'फ़्री-टियर उपलब्ध',
    apiKeyRequiredBadge: 'API कुंजी आवश्यक',
    categoryLabels: {
      preference: 'पसंद',
      personal: 'व्यक्तिगत',
      work: 'कार्य',
      language: 'भाषा',
      other: 'नोट',
    },
  },
};
