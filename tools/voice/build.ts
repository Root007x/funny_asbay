/**
 * Reads every line that is spoken in the game into public/voice/*.mp3 with Gemini's ready-made voices, and writes the
 * list of them to src/game/audio/voiceClips.ts. Each politician is a voice and a manner of speaking of their own;
 * none is made to copy a real person's voice.
 *
 *   npm run build:voice
 *
 * Needs GEMINI_API_KEY (in .env, which is not committed), ffmpeg and a network: the lines are sent to Google.
 * All the lines of one speaker are asked for in one request, so that they sound like the same person; run it again
 * to ask for those that are still without a clip. The reading is
 * cut at its pauses, every piece is written down again by Gemini, and only a clip in which the right words are heard is
 * used (see align.ts). A line without one is read by a stand-in voice, one line at a time, so that what is heard is
 * always what is written.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { EVENT_LINES } from '../../src/game/dialogue/eventLines.ts';
import { LEADERS, type LeaderVoice } from '../../src/game/dialogue/leaders.ts';
import { LINES } from '../../src/game/dialogue/lines.ts';
import { align } from './align.ts';

const run = promisify(execFile);
/** Tried in this order: a free key may ask each of them only a few times a day. */
const MODELS = [
  'gemini-3.8-flash-tts',
  'gemini-3.8-flash-lite-tts',
  'gemini-3.1-flash-tts-preview',
  'gemini-2.5-flash-preview-tts',
  'gemini-2.5-pro-preview-tts',
];
/** Part of every clip's name; change it to have everything recorded again. */
const TAKE = 'gemini-3.8-flash-tts';
/** Stand-ins for what Gemini could not be asked today: edge-tts, if EDGE_TTS holds its path. */
const EDGE = process.env.EDGE_TTS;
const EDGE_VOICES = { woman: 'bn-BD-NabanitaNeural', man: 'bn-BD-PradeepNeural' };
const WOMEN = ['Gacrux', 'Sulafat'];
/** How each stand-in speaks, pitch in Hz and speed in percent, so that no two sound like one person. */
const MANNER: Record<string, [pitch: number, rate: number]> = {
  player: [-4, 4],
  apa: [-12, -12],
  patwari: [6, 16],
  hasnat: [14, 10],
  jamaat: [-8, -12],
  fakhrul: [-18, -16],
  neta: [-22, -6],
  chamcha: [24, 6],
  chakhor: [-6, -18],
  mic: [10, 18],
  selfie: [34, 12],
  chatro: [20, 14],
  jubo: [-13, 8],
  amma: [8, 4],
  abba: [-28, -8],
  khoka: [60, 6],
};
/** Which models write down what is heard, tried in this order. */
const SCRIBES = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-3.5-flash',
];
/** Pieces of sound written down in one request. */
const AT_ONCE = 10;
/** Who is heard first, in case there are not requests for all. */
const FIRST = [
  'neta',
  'player',
  'apa',
  'patwari',
  'jamaat',
  'mic',
  'hasnat',
  'fakhrul',
  'chamcha',
  'chakhor',
  'selfie',
];
const URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const OUT = 'public/voice';
const RAW = 'node_modules/.cache/voice';
const LIST = 'src/game/audio/voiceClips.ts';
/** Recordings of one's own: recordings/<speaker>/<line number>.mp3 (or wav, m4a, ogg). See recordings/lines.md. */
const OWN = 'recordings';
/** The most lines in one request. */
const AT_MOST = 60;
/** The service is busy or has had enough for this minute. */
const TRIES = 6;

/** Whose own lines another one says as well: the card is the hero's. */
const SAME_PERSON: Record<string, string> = { card: 'player', shoe: 'player', apaHit: 'apa', tv: 'apa' };
/** Those who also run, get hit and beg: their chase lines are read in their own voices. */
const LEAGUE = ['neta', 'chamcha', 'chakhor', 'mic', 'selfie', 'chatro', 'jubo'];
/** How anybody sounds who has no voice of their own. */
const ANYBODY = { voice: 'Achird', style: 'Bangladeshi Bengali. An ordinary man in a busy Dhaka street, lively.' };

interface Group {
  /** The kind of speaker, or '' for lines anybody may say. */
  who: string;
  voice: string;
  style: string;
  lines: string[];
}

const chase = [LINES.shout, ...LINES.run, ...LINES.hurt, ...LINES.excuse, ...LINES.border, ...LINES.plead];
const shared = [
  ...chase,
  ...[LINES.leader, ...LINES.notice, ...LINES.hide, ...LINES.innocent, ...LINES.tired, ...LINES.cry],
  ...Object.values(EVENT_LINES).flatMap((roles) => Object.values(roles).flat()),
];

const people = new Map<string, Group>();
for (const [kind, { voice, style, lines }] of Object.entries(LEADERS as Record<string, LeaderVoice>)) {
  // The television is read by itself, so that her other reading need not be made again.
  if (kind === 'tv') continue;
  const who = SAME_PERSON[kind] ?? kind;
  const known = people.get(who);
  if (known) known.lines.push(...lines);
  else people.set(who, { who, voice, style, lines: [...lines] });
}
for (const who of LEAGUE) people.get(who)!.lines.push(...chase);
/** What the league says in passing; a request of its own, so that the other readings need not be made again. */
const chatter = [LINES.leader, ...LINES.notice, ...LINES.hide, ...LINES.innocent, ...LINES.tired, ...LINES.cry];
const more: Group[] = [
  ...LEAGUE.map((who) => ({ ...people.get(who)!, lines: chatter })),
  { ...people.get('apa')!, lines: [...LEADERS.tv.lines] },
  ...Object.entries(LEADERS as Record<string, LeaderVoice>).flatMap(([kind, { more: added }]) =>
    added ? [{ ...people.get(SAME_PERSON[kind] ?? kind)!, lines: [...added] }] : [],
  ),
];
people.set('', { who: '', ...ANYBODY, lines: shared });

const groups: Group[] = [...people.values(), ...more].flatMap((group) => {
  const lines = [...new Set(group.lines)];
  const parts = Math.ceil(lines.length / AT_MOST);
  const size = Math.ceil(lines.length / parts);
  return Array.from({ length: parts }, (_, i) => ({ ...group, lines: lines.slice(i * size, (i + 1) * size) }));
});

const hashOf = (text: string) => createHash('sha1').update(text).digest('hex').slice(0, 10);
const groupHash = ({ voice, style, lines }: Group) => hashOf([TAKE, voice, style, ...lines].join('|'));
const nameOf = (group: Group, words: string) => `g-${hashOf(`${groupHash(group)}|${words}`)}.mp3`;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Models that have had enough for the day, or do not take the request. */
const spent = new Set<string>();

/** The whole of one speaker as one sound file, asked for once and kept. */
async function record(group: Group, key: string): Promise<string> {
  const file = `${RAW}/${groupHash(group)}.wav`;
  if (existsSync(file)) return file;
  for (const model of MODELS) {
    for (let i = 1; !spent.has(model) && i <= TRIES; i++) {
      const response = await fetch(URL, {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          input: [
            {
              type: 'user_input',
              content: [
                {
                  type: 'text',
                  text: group.lines.join(' <long pause> <long pause> '),
                  annotations: [{ type: 'speech_metadata', style: group.style }],
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: { speech_config: [{ voice: group.voice }] },
        }),
        signal: AbortSignal.timeout(600_000),
      });
      if (response.ok) {
        const answer = (await response.json()) as {
          steps?: { type: string; content?: { type: string; data?: string }[] }[];
        };
        const data = answer.steps
          ?.filter((step) => step.type === 'model_output')
          .flatMap((step) => step.content ?? [])
          .findLast((part) => part.type === 'audio')?.data;
        if (!data) throw new Error('No sound in the answer.');
        writeFileSync(file, Buffer.from(data, 'base64'));
        return file;
      }
      const why = (await response.text()).slice(0, 400);
      const busy = response.status === 429 || response.status >= 500;
      if (!busy || why.includes('per day') || i === TRIES) {
        spent.add(model);
        console.warn(`${model}: ${response.status} ${why}`);
      } else await wait(i * 20_000);
    }
  }
  throw new Error('No model is left to ask today.');
}

/** The silences of a sound file that last at least `least` seconds, and how long it is. */
async function silences(file: string, least: number): Promise<{ length: number; gaps: [number, number][] }> {
  const { stderr } = await run('ffmpeg', [
    '-i',
    file,
    '-af',
    `silencedetect=noise=-40dB:d=${least}`,
    '-f',
    'null',
    '-',
  ]);
  const total = /Duration: (\d+):(\d+):([\d.]+)/.exec(stderr)!;
  const length = Number(total[1]) * 3600 + Number(total[2]) * 60 + Number(total[3]);
  const starts = [...stderr.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  return { length, gaps: starts.map((from, i) => [from, ends[i] ?? length]) };
}

/** A stretch longer than this may hold two lines, so it is cut at its shorter pauses as well. */
const LONG = 3.5;

/** The stretches of sound between the pauses of a reading. */
async function piecesOf(file: string): Promise<[number, number][]> {
  const clear = await silences(file, 0.16);
  const fine = await silences(file, 0.07);
  const between = (from: number, to: number, gaps: [number, number][]) => {
    const edges = [from, ...gaps.filter(([a, b]) => a > from && b < to).flat(), to];
    return Array.from({ length: edges.length / 2 }, (_, i): [number, number] => [edges[i * 2], edges[i * 2 + 1]]);
  };
  return between(-1, clear.length + 1, clear.gaps)
    .map(([a, b]): [number, number] => [Math.max(0, a), Math.min(clear.length, b)])
    .flatMap(([a, b]) => (b - a > LONG ? between(a, b, fine.gaps) : [[a, b] as [number, number]]))
    .filter(([a, b]) => b - a > 0.12)
    .map(([a, b]) => [Math.max(0, a - 0.05), Math.min(clear.length, b + 0.07)]);
}

const HEARD = `${RAW}/heard.json`;
/** What has been written down before, so that no piece is sent twice. */
const heard: Record<string, string> = existsSync(HEARD) ? (JSON.parse(readFileSync(HEARD, 'utf8')) as Record<string, string>) : {}; // prettier-ignore

async function scribe(files: string[], key: string): Promise<{ n: number; words: string }[]> {
  const parts = files.flatMap((file, i) => [
    { text: `Clip ${i + 1}:` },
    { inline_data: { mime_type: 'audio/mpeg', data: readFileSync(file).toString('base64') } },
  ]);
  const ask = `Write down, in Bengali script, exactly the words spoken in each of these ${files.length} clips. Do not correct, complete or guess: write only what is audible. Write English words in Bengali script too. Answer with a JSON array with one object for every clip: {"n": clip number, "words": "..."}.`; // prettier-ignore
  const body = JSON.stringify({
    contents: [{ parts: [...parts, { text: ask }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0 },
  });
  for (const model of SCRIBES) {
    for (let i = 1; !spent.has(model) && i <= 3; i++) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
            body,
            signal: AbortSignal.timeout(90_000),
          },
        );
        if (response.ok) {
          const answer = (await response.json()) as { candidates: { content: { parts: { text?: string }[] } }[] };
          return JSON.parse(answer.candidates[0].content.parts.map((p) => p.text ?? '').join('')) as { n: number; words: string }[]; // prettier-ignore
        }
        const why = await response.text();
        if ((response.status !== 429 && response.status < 500) || why.includes('PerDay')) spent.add(model);
        else await wait(i * 15_000);
      } catch {
        await wait(i * 3000);
      }
    }
  }
  throw new Error('No model is left to write down what is heard.');
}

/** What is said in each piece of a reading. */
async function hear(file: string, pieces: [number, number][], key: string): Promise<string[]> {
  const id = (p: [number, number]) => `${file.slice(RAW.length + 1)}:${p[0].toFixed(2)}-${p[1].toFixed(2)}`;
  const unheard = pieces.filter((p) => heard[id(p)] === undefined);
  for (let i = 0; i < unheard.length; i += AT_ONCE) {
    const batch = unheard.slice(i, i + AT_ONCE);
    const files = batch.map((_, j) => `${RAW}/piece-${j}.mp3`);
    for (const [j, [start, end]] of batch.entries())
      await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-ss', start.toFixed(3), '-to', end.toFixed(3), '-ac', '1', '-b:a', '48k', files[j]]); // prettier-ignore
    for (const { n, words } of await scribe(files, key)) if (batch[n - 1]) heard[id(batch[n - 1])] = words;
    writeFileSync(HEARD, JSON.stringify(heard));
  }
  return pieces.map((p) => heard[id(p)] ?? '');
}

async function cut(from: string, [start, end]: [number, number], to: string): Promise<void> {
  // No silence at either end, everybody as loud as everybody else, and small enough for a phone.
  const trim = 'silenceremove=start_periods=1:start_threshold=-45dB';
  const filter = `${trim},areverse,${trim},areverse,loudnorm=I=-15:TP=-1.5`;
  const span = ['-ss', start.toFixed(3), '-to', end.toFixed(3)];
  await run('ffmpeg', ['-v', 'error', '-y', '-i', from, ...span, '-af', filter, '-ac', '1', '-ar', '24000', '-b:a', '40k', to]); // prettier-ignore
}

if (existsSync('.env')) process.loadEnvFile('.env');
const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('Put GEMINI_API_KEY into .env first.');
mkdirSync(OUT, { recursive: true });
mkdirSync(RAW, { recursive: true });

/** The clip that stands in for a line until Gemini has read it. */
const mannerOf = (who: string) => MANNER[who] ?? [0, 0];
const standinOf = (group: Group, words: string) => `e-${hashOf([group.voice, ...mannerOf(group.who), words].join('|'))}.mp3`; // prettier-ignore

async function standin(group: Group, words: string, edge: string): Promise<void> {
  const file = `${OUT}/${standinOf(group, words)}`;
  if (existsSync(file)) return;
  const raw = `${RAW}/${standinOf(group, words)}`;
  const voice = WOMEN.includes(group.voice) ? EDGE_VOICES.woman : EDGE_VOICES.man;
  const [pitch, rate] = mannerOf(group.who);
  const signed = (n: number) => (n < 0 ? `${n}` : `+${n}`);
  const manner = [`--pitch=${signed(pitch)}Hz`, `--rate=${signed(rate)}%`];
  for (let i = 1; i <= TRIES; i++) {
    try {
      await run(edge, ['--voice', voice, ...manner, '--text', words, '--write-media', raw], { timeout: 20_000 });
      await cut(raw, [0, 60], file);
      return;
    } catch {
      await wait(i * 2000);
    }
  }
}

/** The recording made for a line, ready for the game, or nothing. */
const recorded = new Map<string, string>();

async function takeRecordings(): Promise<void> {
  const page = ['# Lines that may be recorded', '', 'Put a recording at recordings/<speaker>/<number>.mp3, then run', '`npm run build:voice`. It takes the place of the synthetic voice.', '']; // prettier-ignore
  for (const [who, { lines: first, more: added }] of Object.entries(LEADERS as Record<string, LeaderVoice>)) {
    const lines = [...first, ...(added ?? [])];
    page.push(`## ${who}`, '', ...lines.map((words, i) => `${i + 1}. ${words}`), '');
    const folder = `${OWN}/${who}`;
    if (!existsSync(folder)) continue;
    for (const name of readdirSync(folder)) {
      const words = lines[Number.parseInt(name, 10) - 1];
      if (!words) continue;
      const clip = `r-${hashOf(readFileSync(`${folder}/${name}`).toString('base64'))}.mp3`;
      if (!existsSync(`${OUT}/${clip}`)) await cut(`${folder}/${name}`, [0, 60], `${OUT}/${clip}`);
      recorded.set(`${SAME_PERSON[who] ?? who}|${words}`, clip);
    }
  }
  mkdirSync(OWN, { recursive: true });
  writeFileSync(`${OWN}/lines.md`, page.join('\n'));
}

/** Lists what is there; a line without a clip comes out as gibberish in the game. */
function list(tidy: boolean): number {
  // A line that two requests read is listed once.
  const rows = new Map<string, string>();
  const wanted = new Set<string>();
  for (const group of groups) {
    for (const words of group.lines) {
      const file = [recorded.get(`${group.who}|${words}`), nameOf(group, words), standinOf(group, words)].find(
        (name): name is string => name !== undefined && existsSync(`${OUT}/${name}`),
      );
      if (!file) continue;
      wanted.add(file);
      const id = group.who ? `${group.who}|${words}` : words;
      if (!rows.has(id)) rows.set(id, `  '${id}': { file: '${file}', own: ${group.who !== ''} },`);
    }
  }
  if (tidy) for (const file of readdirSync(OUT)) if (!wanted.has(file)) rmSync(`${OUT}/${file}`);
  writeFileSync(
    LIST,
    `/** Written by tools/voice/build.ts; do not edit. The clip of every line that has been read aloud. */
export const VOICE_CLIPS: Readonly<Record<string, { file: string; own: boolean }>> = {
${[...rows.values()].join('\n')}
};
`,
  );
  return rows.size;
}

const rank = ({ who }: Group) => (FIRST.includes(who) ? FIRST.indexOf(who) : FIRST.length);
const unread = (group: Group) => group.lines.filter((words) => !existsSync(`${OUT}/${nameOf(group, words)}`));
await takeRecordings();
if (EDGE) {
  // Those who are heard first are made first.
  const wanted = [...groups]
    .sort((a, b) => rank(a) - rank(b))
    .flatMap((group) => unread(group).map((words) => () => standin(group, words, EDGE)));
  console.log(`${wanted.length} stand-ins to make.`);
  let next = 0;
  let done = 0;
  const work = async () => {
    while (next < wanted.length) {
      await wanted[next++]();
      // The game has them as they come.
      if (++done % 150 === 0) console.log(`${done} done, ${list(false)} lines have a clip.`);
    }
  };
  await Promise.all(Array.from({ length: 12 }, work));
  console.log('Every line has a clip.');
}
list(false);
let short = 0;
for (const group of [...groups].sort((a, b) => rank(a) - rank(b))) {
  // Only what has no clip yet is asked for, so that running this again fills the gaps.
  const missing = unread(group);
  if (!missing.length) continue;
  const name = `${group.who || 'anybody'} (${missing.length} lines)`;
  try {
    const raw = await record({ ...group, lines: missing }, key);
    const pieces = await piecesOf(raw);
    const found = align(missing, await hear(raw, pieces, key));
    for (const [i, words] of missing.entries()) {
      const span = found[i];
      if (span) await cut(raw, [pieces[span[0]][0], pieces[span[1]][1]], `${OUT}/${nameOf(group, words)}`);
    }
    console.log(`Read ${name}: the right words are heard in ${found.filter(Boolean).length}.`);
  } catch (error) {
    console.error(`Could not read ${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
  short += unread(group).length;
  // The game has each voice as soon as it is there.
  list(false);
}
console.log(`${list(true)} clips in ${OUT}; ${short} lines are still a stand-in's.`);
