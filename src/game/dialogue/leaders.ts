/**
 * What each politician says, and how the voice tool should read it: a ready-made synthetic voice with its own manner
 * of speaking. The voices are not copies of the real people's, and must not be made to be.
 * This is satire: some lines are what the person is reported to have said, the others are made up for the game.
 */
export interface LeaderVoice {
  /** The ready-made synthetic voice that reads the lines, and how it is to speak; see tools/voice. */
  voice: string;
  style: string;
  lines: readonly string[];
  /** Lines added later. They are read in a request of their own, so that the first reading stays as it is. */
  more?: readonly string[];
}

export const LEADERS = {
  // The hero.
  player: {
    ...{
      voice: 'Charon',
      style:
        'Bangladeshi Bengali. A confident middle-aged man addressing his country: calm, measured, deliberate, a little proud.',
    },
    lines: ['আই হ্যাভ আ প্ল্যান!', 'উই হ্যাভ আ প্ল্যান!', 'ফর দ্য পিপল অফ মাই কান্ট্রি!'],
  },
  // Obaidul Quader.
  neta: {
    ...{
      voice: 'Algenib',
      style:
        'Bangladeshi Bengali. An elderly showman politician at a rally: gravelly, theatrical, drawn-out vowels, punching each slogan.',
    },
    lines: [
      'খেলা হবে!',
      'আমরা পালাবো না!',
      'প্রয়োজনে ফখরুল সাহেবের বাসায় গিয়ে উঠবো!',
      'তলে তলে আপোস হয়ে গেছে!',
      'মাসুদ, তুমি ভালো হয়ে যাও!',
    ],
    more: ['দলে কাউয়া ঢুকে গেছে!', 'আটাশ তারিখ, ভুয়া!', 'আমি বাথরুমে লুকায় ছিলাম!'],
  },
  // Hasan Mahmud.
  chamcha: {
    ...{
      voice: 'Rasalgethi',
      style:
        'Bangladeshi Bengali. A government spokesman at a press briefing: quick, insistent, self-important, nasal.',
    },
    lines: ['এইটা বিরোধী দলের ষড়যন্ত্র!', 'আমার কাছে সব তথ্য আছে!'],
    more: ['আন্দোলন হাওয়ায় মিলায় গেছে!', 'এইটা নিয়ে পরে ব্রিফিং করবো!'],
  },
  // Asaduzzaman Khan.
  chakhor: {
    ...{
      voice: 'Schedar',
      style: 'Bangladeshi Bengali. An old home minister: slow, flat, sleepy bureaucratic reassurance.',
    },
    lines: ['পরিস্থিতি সম্পূর্ণ নিয়ন্ত্রণে!', 'আমরা বিষয়টা দেখতেছি!'],
    more: ['তদন্ত চলছে, শীঘ্রই জানানো হবে!', 'কোথাও কোনো সমস্যা নাই!'],
  },
  // Shamim Osman.
  mic: {
    ...{
      voice: 'Fenrir',
      style:
        'Bangladeshi Bengali. A burly street strongman at a rally: roaring, deep, challenging, dragging the words out like a chant.',
    },
    lines: ['খেলা হবে! খেলা হবে!', 'এই, খেলা কিন্তু হবে!'],
    more: ['আমি একাই খেলবো!', 'খেলতে আইছি, দৌড়াইতে না!'],
  },
  // Mohammad A. Arafat.
  selfie: {
    ...{
      voice: 'Sadachbia',
      style: 'Bangladeshi Bengali. A polished television talking head: smooth, smug, upbeat, explaining it all away.',
    },
    lines: ['এইটা গুজব! ফ্যাক্ট চেক করেন!', 'ভিডিওটা এডিট করা!'],
    more: ['এইটা এআই দিয়ে বানানো!', 'একটা সেলফি তুলেই যাইতাছি!'],
  },
  patwari: {
    ...{
      voice: 'Zubenelgenubi',
      style: 'Bangladeshi Bengali. A young firebrand at a rally: very fast, sharp, sarcastic, cocky and provocative.',
    },
    lines: [
      'আমি একটু ওইভাবেই কথা বলি, সহ্য করতে হবে!',
      'মির্জা আব্বাস, আপনাকে গোনার টাইম নাই!',
      'মির্জা আব্বাস, নিজের ভালো চাইলে চুপ করান!',
      'ভারতীয় আধিপত্যবাদ শেষ করেই বাসায় যাবো!',
      'তারেক রহমান দেশ চালাইতে পারবে না!',
      'ইনকিলাব জিন্দাবাদ! চাঁদাবাজ মুর্দাবাদ!',
    ],
    more: [
      'শাপলা কলি ফুটবেই!',
      'মির্জা আব্বাস চাচা, লাইভে আছি, ফোনটা ধরেন!',
      'আমি কাউরে ছাড় দিয়া কথা কই না!',
      'মাইক দেন ভাই, আরো তিন ঘণ্টার কথা বাকি!',
      'মন্ত্রীর পোলারা প্রিন্স উইলিয়ামের মতো চলে!',
      'এই বক্তব্য ভাইরাল না হইলে আবার বলবো!',
      'সংস্কার চাই! চায়ের দোকানেও সংস্কার চাই!',
      'যুদ্ধ শেষ হয় নাই, আমার কথাও শেষ হয় নাই!',
    ],
  },
  hasnat: {
    ...{
      voice: 'Orus',
      style: 'Bangladeshi Bengali. A young activist talking to a crowd: earnest, casual, quick, a little cheeky.',
    },
    lines: ['একটা ওয়াইফ একটা ইন্সটিটিউশন!', 'নিজের থেকে বেশি শিক্ষিত মেয়ে বিয়ে করেন!', 'আচ্ছা!'],
    more: [
      'কুমিল্লার মানুষ কুমিল্লা বিভাগ চায়!',
      'ভাই, লাইভ চলতেছে তো? শেয়ার দিয়েন!',
      'শিক্ষিত বউ ঘরে আনেন, ঘর আলো হবে!',
      'সিন্ডিকেট ভাঙতে হবে, ডিমের দাম কমাতে হবে!',
      'বিয়ের বাজারেও সংস্কার দরকার!',
      'আমার পাঁচ দফা আছে, ছয় নম্বরটা পরে বলবো!',
      'আচ্ছা আচ্ছা, প্রশ্ন পরে, আগে স্লোগান!',
    ],
  },
  jamaat: {
    ...{
      voice: 'Sadaltager',
      style:
        'Bangladeshi Bengali. An elderly religious politician: very slow, solemn, soft and dignified, long pauses between phrases.',
    },
    lines: [
      'ইনসাফের বাংলাদেশ হবে, ইনশাআল্লাহ!',
      'আমরা ইনসাফ কায়েম করবো!',
      'ন্যায় আর ইনসাফই আমাদের লক্ষ্য!',
      'ইনকিলাব জিন্দাবাদ!',
    ],
    more: [
      'আমরা মালিক হতে চাই না, সেবক হতে চাই!',
      'চাঁদা নেবো না, কাউকে নিতেও দেবো না!',
      'দুর্নীতি করবো না, সহ্যও করবো না!',
      'বেকার ভাতা নয়, যুবকদের হাতে কাজ তুলে দেবো!',
      'দাঁড়িপাল্লা ন্যায়ের প্রতীক!',
      'মা-বোনদের সম্মান আমাদের আমানত!',
      'ভাইয়েরা আমার, একটু ধৈর্য ধরে শোনেন!',
    ],
  },
  // Mirza Fakhrul, on his own stage.
  fakhrul: {
    ...{
      voice: 'Umbriel',
      style:
        'Bangladeshi Bengali. A gentle elderly politician: patient, soft, unhurried, a tired warmth, stressing the last word.',
    },
    lines: ['সবার আগে বাংলাদেশ!', 'ভাইসব, ধৈর্য ধরেন!', 'গণতন্ত্রের জন্য আমরা অনেক লড়াই করেছি!', 'জনগণই সকল ক্ষমতার উৎস!'],
    more: [
      'যাদের পায়ে চপ্পল ছিল না, তারা এখন রোলস রয়েসে ঘুরে!',
      'কথা নিয়ে রাজনীতি করা যায়, জেলে যেতে পারে না সবাই!',
      'ফ্যাসিবাদ সবকিছু তছনছ করে দিয়ে গেছে!',
      'ধানের শীষে ভোট দিন!',
      'একত্রিশ দফা পড়েছেন? আবার পড়েন!',
      'আসুন, আমরা সবাই ঐক্যবদ্ধ হই!',
      'আমি বহুবার জেলে গেছি, ভাই!',
    ],
  },
  // The small fry of the league.
  chatro: {
    ...{
      voice: 'Puck',
      style:
        'Bangladeshi Bengali. A frightened university boy caught in the street: high, breathless, whining and pleading, very fast.',
    },
    lines: ['ভাই, আমি শুধু মিছিলে গেছিলাম!', 'আমি তো পড়ালেখা করি, রাজনীতি বুঝি না!', 'হলের সিটটা ছাইড়া দিছি, ভাই!'],
    more: ['ভাই, কাল আমার পরীক্ষা!', 'আম্মু, আমারে বাঁচাও!'],
  },
  jubo: {
    ...{
      voice: 'Alnilam',
      style: 'Bangladeshi Bengali. A heavy blustering neighbourhood man who is scared now: gruff, loud, out of breath.',
    },
    lines: ['আমি যুবলীগ না, আমি সাধারণ যুবক!', 'টেন্ডারটা জমা দিয়াই যাইতাছি!', 'আমারে চিনেন নাই, আমি অন্য লোক!'],
    more: ['ভাই, চা-নাস্তা খাওয়াই, ছাইড়া দেন!', 'আমার ভুঁড়ি নিয়া দৌড়াইতে পারি না!'],
  },
  // The card, and those who get it.
  card: {
    ...{
      voice: 'Charon',
      style:
        'Bangladeshi Bengali. A confident middle-aged man addressing his country: calm, measured, deliberate, a little proud.',
    },
    lines: ['এই নেন, আপনাদের ফ্যামিলি কার্ড!'],
  },
  shoe: {
    ...{ voice: 'Charon', style: 'Bangladeshi Bengali. A confident middle-aged man, playful and sharp.' },
    lines: ['এই নেন, জুতা!'],
  },
  apaHit: {
    ...{ voice: 'Gacrux', style: 'Bangladeshi Bengali. An elderly woman, startled and indignant, a sharp cry.' },
    lines: ['উফ! জুতা মারে কে!'],
  },
  amma: {
    ...{ voice: 'Sulafat', style: 'Bangladeshi Bengali. A grateful mother: warm, tender, blessing a kind stranger.' },
    lines: ['আল্লাহ আপনার ভালো করুক, বাবা!'],
  },
  abba: {
    ...{ voice: 'Iapetus', style: 'Bangladeshi Bengali. A happy father: plain, pleased, friendly.' },
    lines: ['ধন্যবাদ ভাই, ফ্যামিলি কার্ড পাইছি!'],
  },
  khoka: {
    ...{ voice: 'Leda', style: 'Bangladeshi Bengali. A small excited child: very high, squealing with joy.' },
    lines: ['ইয়ে! ফ্যামিলি কার্ড!'],
  },
  // Sheikh Hasina, beyond the border. Only the lines the maker of the game asked for.
  apa: {
    ...{
      voice: 'Gacrux',
      style:
        'Bangladeshi Bengali. An elderly woman leader in exile: trembling with grief, slow, emotional, then suddenly defiant.',
    },
    lines: ['স্বজন হারানোর বেদনা আমি বুঝি!', 'আমি আসবো!', 'এই দেশ আমার বাবা স্বাধীন করেছে!'],
    more: ['শেখ হাসিনা পালায় না!', 'চট করে ঢুকে পড়বো!'],
  },
  // What she says on the television before the game begins.
  tv: {
    ...{
      voice: 'Gacrux',
      style: 'Bangladeshi Bengali. An elderly woman leader making a solemn television announcement.',
    },
    lines: ['আমি আসবো!', 'আমি আগামী ১৫ ডিসেম্বর চলে আসবো!'],
  },
} as const satisfies Record<string, LeaderVoice>;

/** The lines anybody of this kind may say: the common ones, and their own. */
export function linesOf(common: readonly string[], kind: string): readonly string[] {
  const own = spoken(kind);
  return own.length ? [...common, ...own] : common;
}

/** Everything one of this kind has to say of their own. */
export function spoken(kind: string): readonly string[] {
  const voice = (LEADERS as Record<string, LeaderVoice>)[kind];
  return voice ? [...voice.lines, ...(voice.more ?? [])] : [];
}
