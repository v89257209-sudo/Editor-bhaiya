import type { StudioTemplate } from './templateLibrary';

export type AudioThemeId =
  | 'rangdari'
  | 'bajrang_bali'
  | 'mahadev'
  | 'royal_entry'
  | 'sad_emotional'
  | 'love_romantic'
  | 'birthday_celebration'
  | 'cinematic';

export type SfxPresetId =
  | 'none'
  | 'bass_boom'
  | 'sub_impact'
  | 'thunder'
  | 'temple_bell_shankh'
  | 'temple_bell'
  | 'damru_roll'
  | 'om_resonance'
  | 'royal_braam'
  | 'whoosh_rise'
  | 'party_pop'
  | 'fireworks'
  | 'sparkle_chime'
  | 'soft_rain'
  | 'heartbeat';

export type MusicTrackStyle =
  | 'rangdari_808'
  | 'gangster_trap'
  | 'fearless_drop'
  | 'hanuman_chalisa_drone'
  | 'veer_dhol_bell'
  | 'sankat_peace'
  | 'shiv_tandav'
  | 'kailash_om'
  | 'mahakal_trance'
  | 'royal_brass'
  | 'imperial_fanfare'
  | 'vip_slowmo'
  | 'sad_piano'
  | 'lonely_rain'
  | 'heartbreak_strings'
  | 'romantic_flute'
  | 'golden_wedding'
  | 'acoustic_love'
  | 'birthday_chime'
  | 'festival_party'
  | 'confetti_dance'
  | 'imax_horizon'
  | 'viral_beat'
  | 'cyber_neon';

export interface ThemeMusicTrack {
  id: string;
  title: string;
  style: MusicTrackStyle;
  bpm: number;
  tag: string;
  license: string;
}

export interface ThemeSfxOption {
  id: SfxPresetId;
  label: string;
  desc: string;
}

export interface ThemeDialogueLine {
  id: string;
  label: string;
  text: string;
  language: 'hi' | 'en' | 'hinglish';
  voice: 'Fenrir' | 'Charon' | 'Kore' | 'Puck' | 'Zephyr';
  style: string;
}

export interface ThemeAudioPack {
  id: AudioThemeId;
  label: string;
  emoji: string;
  description: string;
  tracks: ThemeMusicTrack[];
  sfx: ThemeSfxOption[];
  dialogues: ThemeDialogueLine[];
}

export const THEME_AUDIO_PACKS: Record<AudioThemeId, ThemeAudioPack> = {
  rangdari: {
    id: 'rangdari',
    label: 'Rangdari & Attitude Pack',
    emoji: '😎',
    description: 'Bass-boosted 808 drops, impact SFX & fearless boss dialogues',
    tracks: [
      { id: 'r_808', title: 'Rangdari Bass-Boosted 808', style: 'rangdari_808', bpm: 96, tag: 'Bass Boost', license: 'Royalty-Free Studio Synth' },
      { id: 'r_trap', title: 'Dark Gangster Trap Pulse', style: 'gangster_trap', bpm: 88, tag: 'Noir Dark', license: 'Royalty-Free Studio Synth' },
      { id: 'r_drop', title: 'Fearless Heavy Drop', style: 'fearless_drop', bpm: 104, tag: 'Hard Beat', license: 'Royalty-Free Studio Synth' },
    ],
    sfx: [
      { id: 'bass_boom', label: 'Bass Boom & Impact', desc: 'Deep sub drop at intro & transition' },
      { id: 'thunder', label: 'Dramatic Thunder', desc: 'Electric crack & heavy rumble' },
      { id: 'sub_impact', label: 'Cinematic Sub Hit', desc: 'Punchy trailer hit on beat' },
      { id: 'none', label: 'No Extra SFX', desc: 'Music & dialogue only' },
    ],
    dialogues: [
      {
        id: 'rd_1',
        label: 'Attitude Silence (HI)',
        text: 'अंदाज़ अलग है हमारा, नाम सुनते ही खामोशी छा जाती है।',
        language: 'hi',
        voice: 'Fenrir',
        style: 'Deep, calm, powerful cinematic attitude narrator with slow dramatic pauses',
      },
      {
        id: 'rd_2',
        label: 'Lion Time (HI)',
        text: 'शेर कभी शिकार का इंतज़ार नहीं करता, वो अपना वक़्त खुद बनाता है।',
        language: 'hi',
        voice: 'Charon',
        style: 'Bold, commanding, gritty trailer bass voiceover',
      },
      {
        id: 'rd_3',
        label: 'Rangdari Identity (Hinglish)',
        text: 'Rangdari shauk nahi, pehchan hai hamari.',
        language: 'hinglish',
        voice: 'Fenrir',
        style: 'Confident, deep, punchy Indian reel attitude voice',
      },
      {
        id: 'rd_4',
        label: 'Own The Game (EN)',
        text: "Rules don't apply when you own the game.",
        language: 'en',
        voice: 'Charon',
        style: 'Low, intense Hollywood trailer voiceover',
      },
    ],
  },

  bajrang_bali: {
    id: 'bajrang_bali',
    label: 'Bajrang Bali Devotional Pack',
    emoji: '🚩',
    description: 'Hanuman bhajan rhythms, temple bell, shankh conch & Jai Shri Ram chants',
    tracks: [
      { id: 'bb_chalisa', title: 'Hanuman Chalisa Rhythm Drone', style: 'hanuman_chalisa_drone', bpm: 84, tag: 'Bhajan Base', license: 'Royalty-Free Devotional Synth' },
      { id: 'bb_dhol', title: 'Veer Bajrang Dhol & Bell', style: 'veer_dhol_bell', bpm: 92, tag: 'Power Bhakti', license: 'Royalty-Free Devotional Synth' },
      { id: 'bb_peace', title: 'Sankat Mochan Peace Tanpura', style: 'sankat_peace', bpm: 74, tag: 'Calm Aarti', license: 'Royalty-Free Devotional Synth' },
    ],
    sfx: [
      { id: 'temple_bell_shankh', label: 'Temple Bell & Shankh', desc: 'Sacred conch shell + brass ghanti' },
      { id: 'temple_bell', label: 'Sacred Temple Bell', desc: 'Resonant metallic ghanti chime' },
      { id: 'damru_roll', label: 'Devotional Drum Roll', desc: 'Energetic festive temple pulse' },
      { id: 'none', label: 'No Extra SFX', desc: 'Music & chant only' },
    ],
    dialogues: [
      {
        id: 'bb_1',
        label: 'Jai Shri Ram Chant (HI)',
        text: 'जय श्री राम! जय बजरंग बली!',
        language: 'hi',
        voice: 'Charon',
        style: 'Reverent, powerful, resonant devotional chant with temple echo vibe',
      },
      {
        id: 'bb_2',
        label: 'Chalisa Doha (HI)',
        text: 'संकट कटै मिटै सब पीरा, जो सुमिरै हनुमत बलबीरा।',
        language: 'hi',
        voice: 'Charon',
        style: 'Sacred, steady, deep devotional recitation of Hanuman Chalisa verse',
      },
      {
        id: 'bb_3',
        label: 'Faith & Strength (HI)',
        text: 'जहाँ राम का नाम है, वहाँ हर मुश्किल आसान है।',
        language: 'hi',
        voice: 'Fenrir',
        style: 'Calm, inspiring, warm Indian devotional voiceover',
      },
      {
        id: 'bb_4',
        label: 'Strength & Courage (EN)',
        text: 'Strength, devotion, and fearless courage — Jai Hanuman.',
        language: 'en',
        voice: 'Charon',
        style: 'Deep, dignified, inspirational voiceover',
      },
    ],
  },

  mahadev: {
    id: 'mahadev',
    label: 'Mahadev Tandav Pack',
    emoji: '🔱',
    description: 'Shiv Tandav damru rhythms, Kailash Om drone, shankh & Mahakal chants',
    tracks: [
      { id: 'mh_tandav', title: 'Shiv Tandav Damru Pulse', style: 'shiv_tandav', bpm: 100, tag: 'Tandav Energy', license: 'Royalty-Free Devotional Synth' },
      { id: 'mh_om', title: 'Kailash Om Drone', style: 'kailash_om', bpm: 70, tag: 'Mystic Peace', license: 'Royalty-Free Devotional Synth' },
      { id: 'mh_trance', title: 'Mahakal Trance Bass', style: 'mahakal_trance', bpm: 108, tag: 'Epic Bhakti', license: 'Royalty-Free Devotional Synth' },
    ],
    sfx: [
      { id: 'damru_roll', label: 'Damru Roll & Energy', desc: 'Rapid Shiva damru hits on intro' },
      { id: 'temple_bell_shankh', label: 'Shankh & Temple Bell', desc: 'Sacred conch shell blast + bell' },
      { id: 'om_resonance', label: 'Deep Om Resonance', desc: 'Sacred low harmonic Om swell' },
      { id: 'thunder', label: 'Kailash Thunder', desc: 'Dramatic storm strike' },
    ],
    dialogues: [
      {
        id: 'mh_1',
        label: 'Har Har Mahadev (HI)',
        text: 'हर हर महादेव! ॐ नमः शिवाय।',
        language: 'hi',
        voice: 'Charon',
        style: 'Deep, cosmic, reverent Shiva chant with solemn power',
      },
      {
        id: 'mh_2',
        label: 'Mahakal Sharan (HI)',
        text: 'काल के भी काल, महाकाल की शरण में डर कैसा।',
        language: 'hi',
        voice: 'Fenrir',
        style: 'Commanding, deep, spiritual trailer narration',
      },
      {
        id: 'mh_3',
        label: 'Tandav Spirit (HI)',
        text: 'जब डमरू बजता है, तो पूरा ब्रह्मांड जाग उठता है। हर हर महादेव!',
        language: 'hi',
        voice: 'Charon',
        style: 'Epic, thunderous, devotional storytelling voiceover',
      },
      {
        id: 'mh_4',
        label: 'Cosmic Stillness (EN)',
        text: 'Surrender to stillness, rise with power — Har Har Mahadev.',
        language: 'en',
        voice: 'Charon',
        style: 'Calm, deep, atmospheric cinematic narration',
      },
    ],
  },

  royal_entry: {
    id: 'royal_entry',
    label: 'Royal Entry Cinema Pack',
    emoji: '👑',
    description: 'Grand royal brass, imperial timpani, dramatic braam SFX & VIP entry lines',
    tracks: [
      { id: 're_brass', title: 'Royal Brass & Sub Drop', style: 'royal_brass', bpm: 92, tag: 'Grand Entry', license: 'Royalty-Free Studio Synth' },
      { id: 're_fanfare', title: 'Imperial Throne Fanfare', style: 'imperial_fanfare', bpm: 86, tag: 'Majestic', license: 'Royalty-Free Studio Synth' },
      { id: 're_vip', title: 'VIP Slow-Mo Swell', style: 'vip_slowmo', bpm: 80, tag: 'Slow-Mo', license: 'Royalty-Free Studio Synth' },
    ],
    sfx: [
      { id: 'royal_braam', label: 'Royal Cinema Braam', desc: 'Epic horn swell + deep boom' },
      { id: 'whoosh_rise', label: 'Crown Whoosh Rise', desc: 'Smooth cinematic riser sweep' },
      { id: 'bass_boom', label: 'Gate Bass Impact', desc: 'Heavy royal arrival hit' },
      { id: 'none', label: 'No Extra SFX', desc: 'Music & dialogue only' },
    ],
    dialogues: [
      {
        id: 're_1',
        label: 'Royal Arrival (HI)',
        text: 'रास्ता खाली कर दो, अब रॉयल एंट्री होने वाली है।',
        language: 'hi',
        voice: 'Fenrir',
        style: 'Grand, commanding, regal Indian movie trailer announcer',
      },
      {
        id: 're_2',
        label: 'Shakhsiyat (HI)',
        text: 'शख्सियत ऐसी बनाओ, कि महफ़िल खुद खड़ी हो जाए।',
        language: 'hi',
        voice: 'Charon',
        style: 'Composed, noble, deep dramatic narration',
      },
      {
        id: 're_3',
        label: 'No Intro Needed (Hinglish)',
        text: 'Apni entry hi kaafi hai, introduction ki zaroorat nahi.',
        language: 'hinglish',
        voice: 'Fenrir',
        style: 'Confident, smooth, royal swag delivery',
      },
      {
        id: 're_4',
        label: 'Step Aside (EN)',
        text: 'Step aside — the royal entry begins now.',
        language: 'en',
        voice: 'Charon',
        style: 'Majestic, bold, cinematic announcer',
      },
    ],
  },

  sad_emotional: {
    id: 'sad_emotional',
    label: 'Sad & Emotional Pack',
    emoji: '💔',
    description: 'Soulful minor piano, gentle rain ambience & heartfelt poetry dialogues',
    tracks: [
      { id: 'se_piano', title: 'Tearful Piano Echo', style: 'sad_piano', bpm: 68, tag: 'Emotional', license: 'Royalty-Free Studio Synth' },
      { id: 'se_rain', title: 'Lonely Rain Ambient', style: 'lonely_rain', bpm: 64, tag: 'Deep Mood', license: 'Royalty-Free Studio Synth' },
      { id: 'se_strings', title: 'Heartbreak Strings Pad', style: 'heartbreak_strings', bpm: 72, tag: 'Melancholic', license: 'Royalty-Free Studio Synth' },
    ],
    sfx: [
      { id: 'soft_rain', label: 'Soft Rain Texture', desc: 'Gentle atmospheric drizzle' },
      { id: 'heartbeat', label: 'Slow Heartbeat', desc: 'Emotional subtle pulse' },
      { id: 'none', label: 'No Extra SFX', desc: 'Pure piano & dialogue' },
    ],
    dialogues: [
      {
        id: 'se_1',
        label: 'Khamoshi (HI)',
        text: 'कुछ खामोशियाँ, हज़ार शब्दों से ज़्यादा कह जाती हैं।',
        language: 'hi',
        voice: 'Kore',
        style: 'Soft, emotional, slow poetic narration filled with warmth and ache',
      },
      {
        id: 'se_2',
        label: 'Yaadein (HI)',
        text: 'वक़्त ने सब कुछ बदल दिया, बस यादें वही रह गईं।',
        language: 'hi',
        voice: 'Zephyr',
        style: 'Tender, reflective, gentle late-night shayari delivery',
      },
      {
        id: 'se_3',
        label: 'Dil Ki Awaaz (Hinglish)',
        text: 'Dil tootne ki aawaaz nahi hoti, bas insaan badal jaata hai.',
        language: 'hinglish',
        voice: 'Kore',
        style: 'Intimate, heartfelt, soft spoken poetry',
      },
      {
        id: 'se_4',
        label: 'Forever Memories (EN)',
        text: 'Some memories stay forever, even after people leave.',
        language: 'en',
        voice: 'Zephyr',
        style: 'Soft, tender, cinematic emotional voiceover',
      },
    ],
  },

  love_romantic: {
    id: 'love_romantic',
    label: 'Love & Romantic Pack',
    emoji: '❤️',
    description: 'Dreamy flute melodies, golden wedding chords & heartfelt love lines',
    tracks: [
      { id: 'lr_flute', title: 'Dreamy Flute & Chord Swell', style: 'romantic_flute', bpm: 78, tag: 'Soft Love', license: 'Royalty-Free Studio Synth' },
      { id: 'lr_wedding', title: 'Golden Wedding Melody', style: 'golden_wedding', bpm: 84, tag: 'Shaadi Film', license: 'Royalty-Free Studio Synth' },
      { id: 'lr_acoustic', title: 'Velvet Acoustic Arpeggio', style: 'acoustic_love', bpm: 82, tag: 'Sweet Vibe', license: 'Royalty-Free Studio Synth' },
    ],
    sfx: [
      { id: 'sparkle_chime', label: 'Soft Sparkle Chime', desc: 'Dreamy glittering love sweep' },
      { id: 'heartbeat', label: 'Warm Heartbeat', desc: 'Gentle romantic pulse' },
      { id: 'none', label: 'No Extra SFX', desc: 'Pure melody & dialogue' },
    ],
    dialogues: [
      {
        id: 'lr_1',
        label: 'Tumhari Muskaan (HI)',
        text: 'तुम्हारी मुस्कान से ही मेरी दुनिया रोशन होती है।',
        language: 'hi',
        voice: 'Zephyr',
        style: 'Warm, gentle, smiling romantic Hindi voiceover',
      },
      {
        id: 'lr_2',
        label: 'Safar (HI)',
        text: 'साथ तेरा हो, तो हर सफ़र खूबसूरत लगता है।',
        language: 'hi',
        voice: 'Kore',
        style: 'Tender, sincere, dreamy love narration',
      },
      {
        id: 'lr_3',
        label: 'Favorite Story (EN)',
        text: 'Every love story is beautiful, but ours is my favorite.',
        language: 'en',
        voice: 'Zephyr',
        style: 'Warm, romantic wedding film narrator',
      },
      {
        id: 'lr_4',
        label: 'Forever Together (EN)',
        text: 'Two hearts, one timeless promise — forever together.',
        language: 'en',
        voice: 'Kore',
        style: 'Soft, graceful, heartfelt wedding teaser voice',
      },
    ],
  },

  birthday_celebration: {
    id: 'birthday_celebration',
    label: 'Birthday & Celebration Pack',
    emoji: '🎂',
    description: 'Birthday chime melody, festive dance beats, party pop SFX & joyful wishes',
    tracks: [
      { id: 'bc_bday', title: 'Happy Birthday Chime Melody', style: 'birthday_chime', bpm: 116, tag: 'Birthday Song', license: 'Public Domain / Studio Synth' },
      { id: 'bc_party', title: 'Festival Party Beat', style: 'festival_party', bpm: 124, tag: 'Celebration', license: 'Royalty-Free Studio Synth' },
      { id: 'bc_dance', title: 'Energetic Confetti Dance', style: 'confetti_dance', bpm: 128, tag: 'High Energy', license: 'Royalty-Free Studio Synth' },
    ],
    sfx: [
      { id: 'party_pop', label: 'Party Pop & Chime', desc: 'Joyful confetti burst & ding' },
      { id: 'fireworks', label: 'Sparkler Fireworks', desc: 'Festive sky crackle & sparkle' },
      { id: 'sparkle_chime', label: 'Celebration Glitter', desc: 'Bright uplifting chime sweep' },
      { id: 'none', label: 'No Extra SFX', desc: 'Music & wish only' },
    ],
    dialogues: [
      {
        id: 'bc_1',
        label: 'Janmdin Shubhkamna (HI)',
        text: 'जन्मदिन की ढेर सारी शुभकामनाएँ! हमेशा मुस्कुराते रहो।',
        language: 'hi',
        voice: 'Puck',
        style: 'Bright, cheerful, warm celebratory birthday greeting',
      },
      {
        id: 'bc_2',
        label: 'Aaj Ka Din (Hinglish)',
        text: 'Aaj ka din sirf tumhara hai — Happy Birthday!',
        language: 'hinglish',
        voice: 'Zephyr',
        style: 'Excited, joyful, party celebration energy',
      },
      {
        id: 'bc_3',
        label: 'Endless Joy (EN)',
        text: 'Wishing you endless joy, success, and unforgettable memories!',
        language: 'en',
        voice: 'Puck',
        style: 'Upbeat, friendly, enthusiastic birthday voice',
      },
      {
        id: 'bc_4',
        label: 'Celebrate Magic (EN)',
        text: "Let's celebrate the magic of today!",
        language: 'en',
        voice: 'Kore',
        style: 'Lively, radiant, festive announcer',
      },
    ],
  },

  cinematic: {
    id: 'cinematic',
    label: 'Cinematic Creator Pack',
    emoji: '🎬',
    description: 'Epic trailer horizons, viral reel beats, whoosh transitions & bold hooks',
    tracks: [
      { id: 'cn_imax', title: 'IMAX Epic Horizon', style: 'imax_horizon', bpm: 88, tag: '4K Trailer', license: 'Royalty-Free Studio Synth' },
      { id: 'cn_viral', title: 'Viral Creator Beat', style: 'viral_beat', bpm: 124, tag: 'Reels/Shorts', license: 'Royalty-Free Studio Synth' },
      { id: 'cn_cyber', title: 'Cyber Neon Synth', style: 'cyber_neon', bpm: 112, tag: '3D Future', license: 'Royalty-Free Studio Synth' },
    ],
    sfx: [
      { id: 'whoosh_rise', label: 'Transition Whoosh Rise', desc: 'Smooth cinematic sweep on cuts' },
      { id: 'sub_impact', label: 'Trailer Sub Hit', desc: 'Punchy dramatic bass hit' },
      { id: 'sparkle_chime', label: 'Clean Accent Chime', desc: 'Crisp modern creator ding' },
      { id: 'none', label: 'No Extra SFX', desc: 'Music & voice only' },
    ],
    dialogues: [
      {
        id: 'cn_1',
        label: 'Frame Story (EN)',
        text: 'Every frame tells a story worth remembering.',
        language: 'en',
        voice: 'Charon',
        style: 'Crisp, inspiring cinema trailer narrator',
      },
      {
        id: 'cn_2',
        label: 'Wait For Drop (EN)',
        text: 'Turn up the volume — wait for the drop.',
        language: 'en',
        voice: 'Puck',
        style: 'Punchy, energetic short-form creator hook',
      },
      {
        id: 'cn_3',
        label: 'Next Level Edit (Hinglish)',
        text: 'Aaj ka edit next level hone wala hai.',
        language: 'hinglish',
        voice: 'Fenrir',
        style: 'Excited, confident Indian creator vibe',
      },
      {
        id: 'cn_4',
        label: 'Stand Out (EN)',
        text: 'Create bold. Stand out forever.',
        language: 'en',
        voice: 'Kore',
        style: 'Modern, sleek, motivational voiceover',
      },
    ],
  },
};

/** Automatically detects the exact audio theme pack for any template */
export function detectAudioTheme(tpl: StudioTemplate): AudioThemeId {
  const hay = `${tpl.id} ${tpl.name} ${tpl.subcategory} ${tpl.mood || ''} ${tpl.description} ${tpl.keywords.join(' ')}`.toLowerCase();

  if (/bajrang|hanuman|sankat|jai shri ram|बजरंग|हनुमान/.test(hay)) return 'bajrang_bali';
  if (/mahadev|tandav|shiva|bholenath|mahakal|trishul|महादेव|तांडव|शिव/.test(hay)) return 'mahadev';
  if (/rangdari|gangster|mafia|underworld|dabang|bhaukal|रंगदारी|गैंगस्टर/.test(hay)) return 'rangdari';
  if (/royal entry|king has arrived|vip.*entry|रॉयल एंट्री/.test(hay)) return 'royal_entry';
  if (/attitude|sigma|swag|badass|एटीट्यूड/.test(hay)) return 'rangdari';
  if (/birthday|hbd|diwali|holi|navratri|garba|eid|festiv|celebrat|जन्मदिन|दिवाली|होली/.test(hay)) return 'birthday_celebration';
  if (/wedding|shaadi|love|romantic|couple|bride|groom|शादी|विवाह/.test(hay)) return 'love_romantic';
  if (/sad|emotional|heartbreak|alone|poetry|breakup|miss|दर्द|शायरी/.test(hay)) return 'sad_emotional';
  if (/rain/.test(hay) && !/cinematic|travel|4k/.test(hay)) return 'sad_emotional';
  if (/krishna|radha|ganesh|ganpati|prayer|bhakti|devotional|temple|भक्ति/.test(hay)) return 'bajrang_bali';
  if (/royal|crown|throne/.test(hay)) return 'royal_entry';
  return 'cinematic';
}

export function getThemeAudioPack(tpl: StudioTemplate): ThemeAudioPack {
  return THEME_AUDIO_PACKS[detectAudioTheme(tpl)];
}
