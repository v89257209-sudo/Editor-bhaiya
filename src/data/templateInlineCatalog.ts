import type { StudioTemplate } from './templateLibrary';
import { detectAudioTheme, type SfxPresetId, type ThemeDialogueLine } from './themeAudioPacks';

export type ShayariCategory =
  | 'All'
  | 'Attitude'
  | 'Rangdari'
  | 'Royal'
  | 'Love & Romantic'
  | 'Sad & Emotional'
  | 'Devotional'
  | 'Friendship'
  | 'Motivation'
  | 'Birthday & Festival';

export const SHAYARI_CATEGORIES: ShayariCategory[] = [
  'All',
  'Attitude',
  'Rangdari',
  'Royal',
  'Love & Romantic',
  'Sad & Emotional',
  'Devotional',
  'Friendship',
  'Motivation',
  'Birthday & Festival',
];

export interface ShayariItem {
  id: string;
  title: string;
  text: string;
  category: Exclude<ShayariCategory, 'All'>;
  mood: string;
  language: 'hi' | 'hinglish' | 'en';
  tags: string[];
}

export const SHAYARI_LIBRARY: ShayariItem[] = [
  // ATTITUDE
  { id: 'sh-at-1', title: 'Apna Andaz', text: 'ज़िन्दगी अपने दम पर जीते हैं हम, किसी के सहारे की ज़रूरत नहीं।', category: 'Attitude', mood: 'Bold', language: 'hi', tags: ['attitude', 'dam', 'bold', 'एटीट्यूड', 'swag'] },
  { id: 'sh-at-2', title: 'Khamoshi Ki Taakat', text: 'मेरी खामोशी को कमज़ोरी मत समझ, तूफ़ान आने से पहले समंदर भी शांत होता है।', category: 'Attitude', mood: 'Powerful', language: 'hi', tags: ['attitude', 'khamoshi', 'toofan', 'calm', 'sigma'] },
  { id: 'sh-at-3', title: 'Name Is Enough', text: 'हम वहाँ खड़े होते हैं जहाँ मैटर बड़े होते हैं।', category: 'Attitude', mood: 'Swag', language: 'hi', tags: ['attitude', 'matter', 'swag', 'boys', 'reel'] },
  { id: 'sh-at-4', title: 'Apne Rules', text: 'Hum woh nahi jo bheed mein kho jayein, hum woh hain jahan log raasta banayein.', category: 'Attitude', mood: 'Confident', language: 'hinglish', tags: ['attitude', 'rules', 'crowd', 'king', 'hinglish'] },
  { id: 'sh-at-5', title: 'No Competition', text: 'Walk alone, shine loud — let your silence answer every doubt.', category: 'Attitude', mood: 'Cold', language: 'en', tags: ['attitude', 'english', 'silence', 'sigma', 'status'] },
  { id: 'sh-at-6', title: 'Charcha Hi Kaafi Hai', text: 'दुनिया जलती है तो जलने दो, अपना नाम ही काफी है महफ़िल के लिए।', category: 'Attitude', mood: 'Savage', language: 'hi', tags: ['attitude', 'naam', 'jalne', 'mehfil', 'savage'] },

  // RANGDARI
  { id: 'sh-rg-1', title: 'Bhaukal Zindabad', text: 'रुतबा बरक़रार है अपना, शोर नहीं सिर्फ़ ख़ौफ़ काफी है।', category: 'Rangdari', mood: 'Fierce', language: 'hi', tags: ['rangdari', 'bhaukal', 'rutba', 'रंगदारी', 'भौकाल'] },
  { id: 'sh-rg-2', title: 'Dabang Pehchan', text: 'खेल खेलना हो तो दिल से खेलो, वरना हमसे टकराने का अंजाम सबको पता है।', category: 'Rangdari', mood: 'Intense', language: 'hi', tags: ['rangdari', 'dabang', 'gangster', 'don', 'boss'] },
  { id: 'sh-rg-3', title: 'Sher Ka Raaj', text: 'जंगल में एक ही शेर होता है, और बाकी सब बस उसकी दहाड़ सुनते हैं।', category: 'Rangdari', mood: 'Dominant', language: 'hi', tags: ['rangdari', 'sher', 'lion', 'raaj', 'mafia'] },
  { id: 'sh-rg-4', title: 'System Hang', text: 'Humara entry hi kaafi hai, system apne aap hil jata hai.', category: 'Rangdari', mood: 'Mass', language: 'hinglish', tags: ['rangdari', 'system', 'entry', 'mass', 'car'] },
  { id: 'sh-rg-5', title: 'Bina Dar Ke', text: 'डर को डरना सिखाया है हमने, रंगदारी हमारी फ़ितरत में है।', category: 'Rangdari', mood: 'Fearless', language: 'hi', tags: ['rangdari', 'dar', 'fearless', 'UP', 'status'] },

  // ROYAL
  { id: 'sh-re-1', title: 'Shahi Andaaz', text: 'ताज सर पर नहीं, क़िरदार में होना चाहिए — रॉयल्टी खून से नहीं सोच से आती है।', category: 'Royal', mood: 'Majestic', language: 'hi', tags: ['royal', 'shahi', 'taj', 'crown', 'रॉयल'] },
  { id: 'sh-re-2', title: 'Nawab Entry', text: 'हमेशा बादशाह की तरह चलो, क्योंकि दुनिया झुकती सिर्फ़ ताक़त के आगे है।', category: 'Royal', mood: 'Regal', language: 'hi', tags: ['royal', 'badshah', 'nawab', 'entry', 'vip'] },
  { id: 'sh-re-3', title: 'Pure Class', text: 'Royal entry isn’t noise — it’s grace, power, and presence.', category: 'Royal', mood: 'Luxury', language: 'en', tags: ['royal', 'luxury', 'vip', 'red carpet', 'english'] },
  { id: 'sh-re-4', title: 'Maharaja Vibe', text: 'Mehfil sajti hai jab hum kadam rakhte hain, har nazar bas adab se jhukti hai.', category: 'Royal', mood: 'Grand', language: 'hinglish', tags: ['royal', 'maharaja', 'mehfil', 'wedding', 'entry'] },
  { id: 'sh-re-5', title: 'Golden Aura', text: 'सादगी में भी शाही चमक है, अपना अंदाज़ हर किसी से अलग है।', category: 'Royal', mood: 'Elegant', language: 'hi', tags: ['royal', 'gold', 'style', 'hero', 'slowmo'] },

  // LOVE & ROMANTIC
  { id: 'sh-rm-1', title: 'Dil Ki Dhadkan', text: 'तुम साथ हो तो हर शाम खूबसूरत है, मेरी हर ख़ुशी की वजह बस तुम हो।', category: 'Love & Romantic', mood: 'Romantic', language: 'hi', tags: ['love', 'romantic', 'pyaar', 'couple', 'प्यार'] },
  { id: 'sh-rm-2', title: 'Sirf Tum', text: 'हज़ारों चेहरे देखे इस दुनिया में, पर दिल को सुकून सिर्फ़ तुम्हारी मुस्कान से मिला।', category: 'Love & Romantic', mood: 'Sweet', language: 'hi', tags: ['love', 'muskaan', 'sukoon', 'shaadi', 'wedding'] },
  { id: 'sh-rm-3', title: 'Forever Yours', text: 'Tumse milkar lagta hai, har khwaab ko manzil mil gayi.', category: 'Love & Romantic', mood: 'Dreamy', language: 'hinglish', tags: ['love', 'romantic', 'forever', 'dream', 'reel'] },
  { id: 'sh-rm-4', title: 'Soulmate Promise', text: 'In every lifetime, my heart would still search for your smile.', category: 'Love & Romantic', mood: 'Tender', language: 'en', tags: ['love', 'soulmate', 'english', 'wedding', 'anniversary'] },
  { id: 'sh-rm-5', title: 'Pehla Ishq', text: 'आँखों में बसा कर रखा है तुझे, धड़कनों में बस तेरा ही नाम चलता है।', category: 'Love & Romantic', mood: 'Poetic', language: 'hi', tags: ['love', 'ishq', 'dhadkan', 'romantic', 'status'] },

  // SAD & EMOTIONAL
  { id: 'sh-sd-1', title: 'Adhuri Kahani', text: 'कुछ लोग ज़िन्दगी में सबक बनकर आते हैं, और यादें हमेशा के लिए छोड़ जाते हैं।', category: 'Sad & Emotional', mood: 'Deep', language: 'hi', tags: ['sad', 'emotional', 'yaadein', 'dard', 'दर्द'] },
  { id: 'sh-sd-2', title: 'Khamosh Aansoo', text: 'मुस्कुराना अब आदत बन गई है, अंदर का दर्द हर किसी को बताया नहीं जाता।', category: 'Sad & Emotional', mood: 'Heartbreak', language: 'hi', tags: ['sad', 'tears', 'dard', 'alone', 'breakup'] },
  { id: 'sh-sd-3', title: 'Empty Nights', text: 'Waqt ne sab badal diya, bas teri yaad wahi ki wahi ruk gayi.', category: 'Sad & Emotional', mood: 'Melancholic', language: 'hinglish', tags: ['sad', 'yaad', 'waqt', 'night', 'rain'] },
  { id: 'sh-sd-4', title: 'Faded Smile', text: 'We stayed silent with a thousand words left unsaid.', category: 'Sad & Emotional', mood: 'Soft Pain', language: 'en', tags: ['sad', 'english', 'silent', 'broken', 'miss you'] },
  { id: 'sh-sd-5', title: 'Tanha Raatein', text: 'भीड़ में भी अकेलापन महसूस होता है, जब अपना ही कोई अनजान बन जाए।', category: 'Sad & Emotional', mood: 'Lonely', language: 'hi', tags: ['sad', 'akela', 'tanha', 'emotional', 'status'] },

  // DEVOTIONAL (MAHAEV / BAJRANG BALI)
  { id: 'sh-dv-1', title: 'Jai Bajrang Bali', text: 'संकट कटे मिटे सब पीरा, जो सुमिरै हनुमत बलबीरा।', category: 'Devotional', mood: 'Sacred', language: 'hi', tags: ['bajrang bali', 'hanuman', 'bhakti', 'devotional', 'हनुमान', 'बजरंग बली'] },
  { id: 'sh-dv-2', title: 'Mahadev Kripa', text: 'काल भी उसका क्या बिगाड़े, जो भक्त हो महाकाल का।', category: 'Devotional', mood: 'Fierce Bhakti', language: 'hi', tags: ['mahadev', 'mahakal', 'bholenath', 'shiva', 'महादेव'] },
  { id: 'sh-dv-3', title: 'Jai Shri Ram', text: 'जहाँ राम का नाम है, वहीं हर काम आसान है — जय श्री राम।', category: 'Devotional', mood: 'Triumphant', language: 'hi', tags: ['ram', 'jai shri ram', 'bajrang', 'temple', 'bhajan'] },
  { id: 'sh-dv-4', title: 'Bholenath Sahara', text: 'दुनिया से क्या डरना जब सिर पर महादेव का हाथ है।', category: 'Devotional', mood: 'Peaceful', language: 'hi', tags: ['mahadev', 'bholenath', 'peace', 'morning', 'kailash'] },
  { id: 'sh-dv-5', title: 'Pawanputra Shakti', text: 'मन में शक्ति और विश्वास जगे, जब बजरंग बली का नाम लगे।', category: 'Devotional', mood: 'Energetic', language: 'hi', tags: ['hanuman', 'bajrang bali', 'shakti', 'tuesday', 'aarti'] },

  // FRIENDSHIP
  { id: 'sh-fr-1', title: 'Sacchi Dosti', text: 'यार कम हों पर ख़ास हों, जो हर मुश्किल में साथ खड़े हों।', category: 'Friendship', mood: 'Warm', language: 'hi', tags: ['dosti', 'friendship', 'yaar', 'friends', 'bhai'] },
  { id: 'sh-fr-2', title: 'Brothers Forever', text: 'Dosti woh nahi jo bas khushi mein ho, asli yaari to mushkil mein pehchani jati hai.', category: 'Friendship', mood: 'Loyal', language: 'hinglish', tags: ['dosti', 'bhai', 'loyal', 'group', 'status'] },
  { id: 'sh-fr-3', title: 'Beparwah Yaar', text: 'लाखों रिश्ते हैं दुनिया में, पर यारों के बिना हर महफ़िल अधूरी है।', category: 'Friendship', mood: 'Fun', language: 'hi', tags: ['yaar', 'friends', 'fun', 'college', 'trip'] },

  // MOTIVATION
  { id: 'sh-mv-1', title: 'Udaan', text: 'रास्ते मुश्किल सही, पर इरादे अटल हों तो मंज़िल खुद झुक जाती है।', category: 'Motivation', mood: 'Inspiring', language: 'hi', tags: ['motivation', 'success', 'dream', 'hardwork', 'manzil'] },
  { id: 'sh-mv-2', title: 'Rise Daily', text: 'Mehnat itni khamoshi se karo ki kamyabi shor macha de.', category: 'Motivation', mood: 'Driven', language: 'hinglish', tags: ['motivation', 'mehnat', 'kamyabi', 'gym', 'grind'] },
  { id: 'sh-mv-3', title: 'Unstoppable', text: 'Every setback is setup for a stronger comeback.', category: 'Motivation', mood: 'Bold', language: 'en', tags: ['motivation', 'english', 'comeback', 'focus', 'reels'] },

  // BIRTHDAY & FESTIVAL
  { id: 'sh-bf-1', title: 'Janmdin Mubarak', text: 'हँसते रहो मुस्कुराते रहो, हर साल यूँ ही ख़ुशियाँ मनाते रहो — जन्मदिन मुबारक।', category: 'Birthday & Festival', mood: 'Joyful', language: 'hi', tags: ['birthday', 'janmdin', 'wish', 'hbd', 'जन्मदिन'] },
  { id: 'sh-bf-2', title: 'Best Birthday Wish', text: 'May your days shine bright, your dreams fly high, and smiles never fade.', category: 'Birthday & Festival', mood: 'Celebration', language: 'en', tags: ['birthday', 'english', 'party', 'cake', 'celebration'] },
  { id: 'sh-bf-3', title: 'Tyohar Ki Khushiyan', text: 'दीपों की रौशनी और अपनों का प्यार, ख़ुशियों से भरा हो आपका हर त्यौहार।', category: 'Birthday & Festival', mood: 'Festive', language: 'hi', tags: ['festival', 'diwali', 'holi', 'navratri', 'lights'] },
];

export type DialogueCategory =
  | 'All'
  | 'Rangdari'
  | 'Attitude'
  | 'Royal'
  | 'Devotional'
  | 'Cinematic'
  | 'Love & Romantic'
  | 'Sad & Emotional'
  | 'Birthday & Festival';

export const DIALOGUE_CATEGORIES: DialogueCategory[] = [
  'All',
  'Rangdari',
  'Attitude',
  'Royal',
  'Devotional',
  'Cinematic',
  'Love & Romantic',
  'Sad & Emotional',
  'Birthday & Festival',
];

export interface SearchableDialogueItem extends ThemeDialogueLine {
  category: Exclude<DialogueCategory, 'All'>;
  tags: string[];
}

export const DIALOGUE_LIBRARY: SearchableDialogueItem[] = [
  // RANGDARI
  { id: 'dl-rg-1', category: 'Rangdari', label: 'Naam Hi Kaafi', text: 'अंदाज़ अलग है हमारा, नाम सुनते ही खामोशी छा जाती है।', language: 'hi', voice: 'Fenrir', style: 'Deep, calm, powerful cinematic narrator with slow dramatic pauses', tags: ['rangdari', 'boss', 'khamoshi', 'attitude', 'रंगदारी'] },
  { id: 'dl-rg-2', category: 'Rangdari', label: 'Sher Ka Waqt', text: 'शेर कभी शिकार का इंतज़ार नहीं करता, वो अपना वक़्त खुद बनाता है।', language: 'hi', voice: 'Fenrir', style: 'Commanding intense movie trailer voice', tags: ['rangdari', 'sher', 'lion', 'dabang', 'gangster'] },
  { id: 'dl-rg-3', category: 'Rangdari', label: 'Bhaukal Entry', text: 'रंगदारी की बात छोड़ो, हमारी सादगी से भी लोग सहम जाते हैं।', language: 'hi', voice: 'Charon', style: 'Heavy menacing slow delivery', tags: ['rangdari', 'bhaukal', 'entry', 'mass', 'भौकाल'] },
  { id: 'dl-rg-4', category: 'Rangdari', label: 'System Apna Hai', text: 'Hum kisi ke peeche nahi chalte, jahan se hum guzarte hain wahi raasta banta hai.', language: 'hinglish', voice: 'Fenrir', style: 'Confident fearless street boss', tags: ['rangdari', 'system', 'boss', 'car', 'slowmo'] },
  { id: 'dl-rg-5', category: 'Rangdari', label: 'Respect Or Fear', text: 'I don’t chase respect. My presence demands it.', language: 'en', voice: 'Fenrir', style: 'Low gritty trailer narrator', tags: ['rangdari', 'mafia', 'english', 'gangster', 'dark'] },

  // ATTITUDE
  { id: 'dl-at-1', category: 'Attitude', label: 'Apni Marzi', text: 'दुनिया क्या सोचेगी ये सोचना छोड़ दिया, अब ज़िन्दगी अपनी मर्ज़ी से चलती है।', language: 'hi', voice: 'Charon', style: 'Smooth bold confident voice', tags: ['attitude', 'swag', 'rules', 'boys', 'एटीट्यूड'] },
  { id: 'dl-at-2', category: 'Attitude', label: 'Silence Power', text: 'चुप रहना हमारी आदत है, इसे कमज़ोरी समझने की गलती मत करना।', language: 'hi', voice: 'Fenrir', style: 'Calm cold powerful tone', tags: ['attitude', 'silence', 'sigma', 'status'] },
  { id: 'dl-at-3', category: 'Attitude', label: 'No Backup Needed', text: 'हम अकेले ही काफी हैं, सौ लोगों की भीड़ का मुकाबला करने के लिए।', language: 'hi', voice: 'Fenrir', style: 'Strong heroic punch', tags: ['attitude', 'alone', 'hero', 'mass'] },
  { id: 'dl-at-4', category: 'Attitude', label: 'Game Changer', text: 'Log khel khatam hone ka intezaar karte hain, hum game hi badal dete hain.', language: 'hinglish', voice: 'Charon', style: 'Sharp swagger pace', tags: ['attitude', 'game', 'reel', 'trending'] },
  { id: 'dl-at-5', category: 'Attitude', label: 'Built Different', text: 'Watch closely — legends never ask for permission.', language: 'en', voice: 'Fenrir', style: 'Deep cinematic trailer tone', tags: ['attitude', 'english', 'legend', 'gym'] },

  // ROYAL
  { id: 'dl-re-1', category: 'Royal', label: 'Shahi Entry', text: 'अब समय आ गया है असली शान देखने का — रॉयल एंट्री।', language: 'hi', voice: 'Charon', style: 'Grand majestic royal announcer', tags: ['royal', 'entry', 'shahi', 'vip', 'रॉयल'] },
  { id: 'dl-re-2', category: 'Royal', label: 'Badshah Qirdar', text: 'ताज सर पर नहीं, क़िरदार में होता है।', language: 'hi', voice: 'Fenrir', style: 'Dignified warm regal resonance', tags: ['royal', 'crown', 'king', 'badshah'] },
  { id: 'dl-re-3', category: 'Royal', label: 'Royal Arrival', text: 'When royalty enters, the entire room slows down.', language: 'en', voice: 'Charon', style: 'Velvet luxury trailer voice', tags: ['royal', 'english', 'luxury', 'slowmo', 'vip'] },
  { id: 'dl-re-4', category: 'Royal', label: 'Maharaja Swag', text: 'Har shor ke upar ek shaan hoti hai — bas wahi humari pehchan hai.', language: 'hinglish', voice: 'Fenrir', style: 'Regal calm authority', tags: ['royal', 'maharaja', 'wedding', 'entry'] },

  // DEVOTIONAL
  { id: 'dl-dv-1', category: 'Devotional', label: 'Jai Bajrang Bali', text: 'जय श्री राम! जब बजरंग बली साथ हों, तो हर असंभव काम संभव है।', language: 'hi', voice: 'Fenrir', style: 'Devotional powerful temple chant resonance', tags: ['bajrang bali', 'hanuman', 'jai shri ram', 'devotional', 'हनुमान'] },
  { id: 'dl-dv-2', category: 'Devotional', label: 'Sankat Mochan', text: 'संकट कटे मिटे सब पीरा, जो सुमिरै हनुमत बलबीरा।', language: 'hi', voice: 'Charon', style: 'Reverent calm devotional recitation', tags: ['hanuman', 'chalisa', 'sankat mochan', 'bhajan'] },
  { id: 'dl-dv-3', category: 'Devotional', label: 'Har Har Mahadev', text: 'हर हर महादेव! काल भी उनका क्या बिगाड़े जो महाकाल के भक्त हों।', language: 'hi', voice: 'Fenrir', style: 'Fierce sacred thunderous voice', tags: ['mahadev', 'mahakal', 'shiva', 'tandav', 'महादेव'] },
  { id: 'dl-dv-4', category: 'Devotional', label: 'Om Namah Shivaya', text: 'ॐ नमः शिवाय। अंत ही आरंभ है, महादेव सबके साथ हैं।', language: 'hi', voice: 'Charon', style: 'Deep serene meditative echo', tags: ['mahadev', 'om', 'bholenath', 'peace', 'shiva'] },
  { id: 'dl-dv-5', category: 'Devotional', label: 'Pawanputra Bless', text: 'पवनपुत्र हनुमान जी की कृपा से जीवन में शक्ति, साहस और विजय मिले।', language: 'hi', voice: 'Zephyr', style: 'Warm sacred blessing tone', tags: ['bajrang bali', 'hanuman', 'tuesday', 'morning'] },

  // CINEMATIC
  { id: 'dl-cn-1', category: 'Cinematic', label: 'Story Begins', text: 'हर बड़ी कहानी एक छोटे से फ़ैसले से शुरू होती है।', language: 'hi', voice: 'Charon', style: 'Epic film trailer narrator', tags: ['cinematic', '4k', 'story', 'trailer', 'movie'] },
  { id: 'dl-cn-2', category: 'Cinematic', label: 'Epic Opening', text: 'This is not just a moment — this is the beginning of something unforgettable.', language: 'en', voice: 'Fenrir', style: 'Hollywood IMAX trailer voice', tags: ['cinematic', 'english', 'imax', 'teaser', 'intro'] },
  { id: 'dl-cn-3', category: 'Cinematic', label: 'New Chapter', text: 'Ek naya safar, ek nayi kahani — ab parda uthne wala hai.', language: 'hinglish', voice: 'Charon', style: 'Dramatic smooth build-up', tags: ['cinematic', 'travel', 'reel', 'shorts', 'new'] },
  { id: 'dl-cn-4', category: 'Cinematic', label: 'Hero Return', text: 'खामोशी के पीछे सबसे बड़ा तूफ़ान छुपा होता है। तैयार हो जाइए।', language: 'hi', voice: 'Fenrir', style: 'Suspenseful rising trailer delivery', tags: ['cinematic', 'suspense', 'action', 'hero'] },

  // LOVE & ROMANTIC
  { id: 'dl-rm-1', category: 'Love & Romantic', label: 'Forever With You', text: 'तुम मेरी ज़िन्दगी की सबसे खूबसूरत कहानी हो, और मैं हर पल तुम्हारे साथ जीना चाहता हूँ।', language: 'hi', voice: 'Zephyr', style: 'Soft warm romantic whisper', tags: ['love', 'romantic', 'couple', 'wedding', 'प्यार'] },
  { id: 'dl-rm-2', category: 'Love & Romantic', label: 'First Glance', text: 'Some people feel like home from the very first smile.', language: 'en', voice: 'Kore', style: 'Warm intimate cinema narration', tags: ['love', 'english', 'wedding', 'date'] },
  { id: 'dl-rm-3', category: 'Love & Romantic', label: 'Pyaar Ka Vaada', text: 'सौ जन्म भी मिलें तो हर बार दिल तुम्हें ही चुनेगा।', language: 'hi', voice: 'Zephyr', style: 'Gentle poetic delivery', tags: ['love', 'shaadi', 'anniversary', 'vaada'] },

  // SAD & EMOTIONAL
  { id: 'dl-sd-1', category: 'Sad & Emotional', label: 'Silent Goodbyes', text: 'कुछ रिश्ते टूटते नहीं, बस वक़्त के साथ ख़ामोश हो जाते हैं।', language: 'hi', voice: 'Zephyr', style: 'Soft vulnerable emotional tone', tags: ['sad', 'emotional', 'breakup', 'alone', 'दर्द'] },
  { id: 'dl-sd-2', category: 'Sad & Emotional', label: 'Missing You', text: 'Sabse gehra dard wahi hota hai jise aap kisi ko keh nahi sakte.', language: 'hinglish', voice: 'Charon', style: 'Slow heartfelt delivery', tags: ['sad', 'dard', 'yaad', 'poetry', 'night'] },

  // BIRTHDAY & FESTIVAL
  { id: 'dl-bf-1', category: 'Birthday & Festival', label: 'Happy Birthday HI', text: 'जन्मदिन की ढेर सारी शुभकामनाएँ! आपका हर दिन ख़ुशियों और कामयाबी से चमके।', language: 'hi', voice: 'Puck', style: 'Cheerful celebratory energetic voice', tags: ['birthday', 'wish', 'celebration', 'party', 'जन्मदिन'] },
  { id: 'dl-bf-2', category: 'Birthday & Festival', label: 'Happy Birthday EN', text: 'Wishing you a joyful birthday filled with laughter, success, and unforgettable memories!', language: 'en', voice: 'Puck', style: 'Warm upbeat celebration tone', tags: ['birthday', 'english', 'hbd', 'friends'] },
  { id: 'dl-bf-3', category: 'Birthday & Festival', label: 'Festival Cheer', text: 'इस पावन त्यौहार पर आपके घर में सुख, शांति और खुशियों की बरसात हो!', language: 'hi', voice: 'Zephyr', style: 'Festive warm smiling voice', tags: ['festival', 'diwali', 'holi', 'navratri'] },
];

export type SfxCategory = 'All' | 'Impact & Bass' | 'Devotional' | 'Cinematic' | 'Celebration' | 'Atmosphere';

export const SFX_CATEGORIES: SfxCategory[] = [
  'All',
  'Impact & Bass',
  'Devotional',
  'Cinematic',
  'Celebration',
  'Atmosphere',
];

export interface SearchableSfxItem {
  id: SfxPresetId;
  label: string;
  desc: string;
  category: Exclude<SfxCategory, 'All'>;
  tags: string[];
}

export const SFX_LIBRARY: SearchableSfxItem[] = [
  { id: 'bass_boom', label: 'Bass Boom 808', desc: 'Deep sub-bass drop for rangdari & attitude cuts', category: 'Impact & Bass', tags: ['bass', 'boom', '808', 'drop', 'rangdari', 'attitude', 'entry'] },
  { id: 'sub_impact', label: 'Cinematic Sub Hit', desc: 'Punchy trailer boom on beat transitions', category: 'Impact & Bass', tags: ['impact', 'hit', 'sub', 'trailer', 'beat', 'punch'] },
  { id: 'royal_braam', label: 'Royal Brass Braam', desc: 'Heavy imperial horn entrance swell', category: 'Cinematic', tags: ['royal', 'brass', 'braam', 'horn', 'king', 'vip', 'entry'] },
  { id: 'thunder', label: 'Thunder Crack', desc: 'Electric lightning strike & deep rumble', category: 'Cinematic', tags: ['thunder', 'lightning', 'storm', 'dramatic', 'mahadev', 'entry'] },
  { id: 'whoosh_rise', label: 'Speed Whoosh Riser', desc: 'Sweeping zoom & transition rise', category: 'Cinematic', tags: ['whoosh', 'riser', 'transition', 'zoom', 'reel', 'shorts'] },
  { id: 'temple_bell_shankh', label: 'Temple Bell & Shankh', desc: 'Sacred brass ghanti with resonant shankh blow', category: 'Devotional', tags: ['temple', 'bell', 'shankh', 'hanuman', 'bajrang', 'bhakti', 'aarti'] },
  { id: 'temple_bell', label: 'Mandir Ghanti Chime', desc: 'Clear metallic temple bell ring', category: 'Devotional', tags: ['mandir', 'bell', 'ghanti', 'pooja', 'morning', 'peace'] },
  { id: 'damru_roll', label: 'Shiv Damru Roll', desc: 'Rapid rhythmic damru roll for Mahadev edits', category: 'Devotional', tags: ['damru', 'mahadev', 'shiva', 'tandav', 'bholenath', 'mahakal'] },
  { id: 'om_resonance', label: 'Deep Om Resonance', desc: 'Warm cosmic vibrating drone chord', category: 'Devotional', tags: ['om', 'chant', 'mahadev', 'kailash', 'meditation', 'spiritual'] },
  { id: 'party_pop', label: 'Party Pop & Cheer', desc: 'Bright confetti pop burst for birthdays', category: 'Celebration', tags: ['party', 'pop', 'birthday', 'confetti', 'celebration', 'wish'] },
  { id: 'fireworks', label: 'Festival Fireworks', desc: 'Sparkling aerial bursts for Diwali & events', category: 'Celebration', tags: ['fireworks', 'diwali', 'cracker', 'festival', 'holi', 'night'] },
  { id: 'sparkle_chime', label: 'Golden Sparkle Chime', desc: 'Dreamy shimmering bells for love & wedding', category: 'Celebration', tags: ['sparkle', 'chime', 'magic', 'romantic', 'wedding', 'shine'] },
  { id: 'soft_rain', label: 'Soft Rain Ambience', desc: 'Gentle atmospheric rainfall for sad/romantic mood', category: 'Atmosphere', tags: ['rain', 'sad', 'emotional', 'romantic', 'weather', 'ambient'] },
  { id: 'heartbeat', label: 'Dramatic Heartbeat', desc: 'Slow tense double-thump for suspense & emotion', category: 'Atmosphere', tags: ['heartbeat', 'emotional', 'sad', 'suspense', 'love', 'tension'] },
  { id: 'none', label: 'No Intro SFX', desc: 'Play clean music and dialogue only', category: 'Atmosphere', tags: ['none', 'mute', 'off', 'clean'] },
];

export function getDefaultShayariForTemplate(tpl: StudioTemplate): string {
  const theme = detectAudioTheme(tpl);
  switch (theme) {
    case 'rangdari':
      return SHAYARI_LIBRARY.find((s) => s.id === 'sh-rg-1')!.text;
    case 'bajrang_bali':
      return SHAYARI_LIBRARY.find((s) => s.id === 'sh-dv-1')!.text;
    case 'mahadev':
      return SHAYARI_LIBRARY.find((s) => s.id === 'sh-dv-2')!.text;
    case 'royal_entry':
      return SHAYARI_LIBRARY.find((s) => s.id === 'sh-re-1')!.text;
    case 'love_romantic':
      return SHAYARI_LIBRARY.find((s) => s.id === 'sh-rm-1')!.text;
    case 'sad_emotional':
      return SHAYARI_LIBRARY.find((s) => s.id === 'sh-sd-1')!.text;
    case 'birthday_celebration':
      return SHAYARI_LIBRARY.find((s) => s.id === 'sh-bf-1')!.text;
    default:
      return SHAYARI_LIBRARY.find((s) => s.id === 'sh-at-2')!.text;
  }
}

export function searchShayariLibrary(query: string, category: ShayariCategory = 'All'): ShayariItem[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return SHAYARI_LIBRARY.filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    if (tokens.length === 0) return true;
    const hay = [item.title, item.text, item.category, item.mood, ...item.tags].join(' ').toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });
}

export function searchDialogueLibrary(query: string, category: DialogueCategory = 'All'): SearchableDialogueItem[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return DIALOGUE_LIBRARY.filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    if (tokens.length === 0) return true;
    const hay = [item.label, item.text, item.category, item.style, ...item.tags].join(' ').toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });
}

export function searchSfxLibrary(query: string, category: SfxCategory = 'All'): SearchableSfxItem[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return SFX_LIBRARY.filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    if (tokens.length === 0) return true;
    const hay = [item.label, item.desc, item.category, ...item.tags].join(' ').toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });
}
