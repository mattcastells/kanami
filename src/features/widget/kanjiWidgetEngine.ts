// Lógica PURA del widget de kanji: qué kanji se muestra, cuándo cambia y qué ya
// aprendiste. Sin React ni archivos: el store persiste, el task handler orquesta.
//
// - Un kanji por día: al cambiar el día (en el próximo update del sistema) sale otro.
// - ↻ (refresh) saca otro al azar, sin repetir el actual.
// - `learned`: los kanji que ya no tienen que salir. El widget no tiene botón para
//   eso (a propósito: no ensucia el diseño); se marcan desde la app. No toca
//   kanji-progress.json (eso lo mueven los juegos).

import type { KanjiEntry, KanjiReading } from '../../types/kanji';

export type KanjiWidgetState = {
  current: string | null;
  shownOn: string; // YYYY-MM-DD del día en que salió `current`
  learned: string[];
};

export const EMPTY_KANJI_WIDGET_STATE: KanjiWidgetState = { current: null, shownOn: '', learned: [] };

export function normalizeKanjiWidgetState(value: unknown): KanjiWidgetState {
  if (!value || typeof value !== 'object') return EMPTY_KANJI_WIDGET_STATE;
  const record = value as Record<string, unknown>;
  return {
    current: typeof record.current === 'string' ? record.current : null,
    shownOn: typeof record.shownOn === 'string' ? record.shownOn : '',
    learned: Array.isArray(record.learned)
      ? [...new Set(record.learned.filter((item): item is string => typeof item === 'string'))]
      : [],
  };
}

export function getPendingDeck(deck: readonly string[], state: KanjiWidgetState): string[] {
  const learned = new Set(state.learned);
  return deck.filter((char) => !learned.has(char));
}

function pickOther(pending: string[], avoid: string | null, random: () => number): string | null {
  if (pending.length === 0) return null;
  const pool = pending.length > 1 ? pending.filter((char) => char !== avoid) : pending;
  return pool[Math.floor(random() * pool.length)] ?? pool[0];
}

// Lo que corre en cada update del sistema: si cambió el día, o el actual ya no está en
// el mazo (lo aprendiste, o se sacó de la lista), sale otro.
export function ensureCurrent(
  state: KanjiWidgetState,
  deck: readonly string[],
  today: string,
  random: () => number,
): KanjiWidgetState {
  const pending = getPendingDeck(deck, state);
  const stillValid = state.current !== null && pending.includes(state.current);
  if (stillValid && state.shownOn === today) return state;
  return { ...state, current: pickOther(pending, state.current, random), shownOn: today };
}

export function refreshKanji(
  state: KanjiWidgetState,
  deck: readonly string[],
  today: string,
  random: () => number,
): KanjiWidgetState {
  return { ...state, current: pickOther(getPendingDeck(deck, state), state.current, random), shownOn: today };
}

// ── Lo que dibuja el widget ──────────────────────────────────────────────────

export type KanjiWidgetCard = {
  char: string;
  meaning: string;
  on: string; // hasta 2: 'ニチ・ジツ'; '—' si no tiene
  kun: string;
  onFirst: string; // solo la principal, para los tamaños chicos: 'ニチ'
  kunFirst: string;
  sentence: { jp: string; kana: string | null; es: string };
  // Hasta 2 palabras donde aparece (de `examples`, sin la del kanji solo: 山 = やま).
  words: { jp: string; kana: string; es: string }[];
};

// ── El kanji pintado dentro del texto ───────────────────────────────────────
// El widget no tiene spans: un texto con el kanji en otro color son varios textos en
// fila. Por eso el corte de renglón lo hacemos acá, en los espacios (las oraciones de
// la app separan palabras con espacio), estimando el ancho: kana/kanji = 1em, ASCII = ½.

export type TextSegment = { text: string; highlight: boolean };

function emWidth(text: string): number {
  let width = 0;
  for (const char of text) width += char.charCodeAt(0) < 0x80 ? 0.5 : 1;
  return width;
}

export function splitHighlight(text: string, target: string): TextSegment[] {
  const parts = text.split(target);
  const segments: TextSegment[] = [];
  parts.forEach((part, index) => {
    if (part) segments.push({ text: part, highlight: false });
    if (index < parts.length - 1) segments.push({ text: target, highlight: true });
  });
  return segments;
}

export function layoutHighlightedLines(text: string, target: string, maxEm: number): TextSegment[][] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(' ')) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && emWidth(candidate) > maxEm) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.map((line) => splitHighlight(line, target));
}

function joinReadings(readings: KanjiReading[], max: number): string {
  return readings.length === 0 ? '—' : readings.slice(0, max).map((reading) => reading.kana).join('・');
}

export function buildKanjiWidgetCard(entry: KanjiEntry): KanjiWidgetCard {
  return {
    char: entry.char,
    meaning: entry.meaning,
    on: joinReadings(entry.on, 2),
    kun: joinReadings(entry.kun, 2),
    onFirst: joinReadings(entry.on, 1),
    kunFirst: joinReadings(entry.kun, 1),
    sentence: {
      jp: entry.sentence.jp,
      // La línea en kana solo si aporta (si la oración no tiene kanji, sería repetirla).
      kana: entry.sentence.kana !== entry.sentence.jp ? entry.sentence.kana : null,
      es: entry.sentence.es,
    },
    words: entry.examples
      .filter((example) => example.jp !== entry.char && example.jp.includes(entry.char))
      .slice(0, 2)
      .map(({ jp, kana, es }) => ({ jp, kana, es })),
  };
}

// Qué disposición usa el widget según el lugar que le dio el launcher (en dp).
export type KanjiWidgetLayout = 'row' | 'small' | 'medium' | 'large' | 'full';

export function pickKanjiWidgetLayout(width: number, height: number): KanjiWidgetLayout {
  if (height < 110) return 'row';
  if (width < 250) return 'small';
  if (height < 300) return 'medium';
  if (height < 520) return 'large';
  return 'full';
}
