// Orquesta el widget de kanji: corre en el headless task de Android cada vez que el
// sistema lo agrega, lo actualiza (una vez por hora), lo redimensiona o lo tocás.
// Lee estado + apariencia, aplica la acción con el engine, guarda y dibuja.

import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { findKanjiEntry } from '../kanji/kanjiCatalog';
import { localDayString } from '../progress/progressStore';
import { PALETTES } from '../../theme/theme';
import { KANJI_WIDGET_DECK } from './kanjiWidgetDeck';
import {
  buildKanjiWidgetCard,
  ensureCurrent,
  KanjiWidgetState,
  pickKanjiWidgetLayout,
  refreshKanji,
} from './kanjiWidgetEngine';
import {
  KanjiWidgetAppearance,
  loadKanjiWidgetAppearance,
  loadKanjiWidgetState,
  saveKanjiWidgetState,
} from './kanjiWidgetStore';
import { KANJI_WIDGET_REFRESH, KanjiLockWidget, KanjiWidget } from './KanjiWidget';

export const KANJI_WIDGET_NAMES = { home: 'Kanji', lock: 'KanjiLock' } as const;

// Solo lo que existe en el dataset: un carácter de la lista sin ficha se ignora.
const DECK = KANJI_WIDGET_DECK.filter((char) => findKanjiEntry(char));

function applyAction(state: KanjiWidgetState, clickAction: string | undefined, today: string) {
  return clickAction === KANJI_WIDGET_REFRESH
    ? refreshKanji(state, DECK, today, Math.random)
    : ensureCurrent(state, DECK, today, Math.random);
}

export function renderKanjiWidget(
  widgetName: string,
  width: number,
  height: number,
  state: KanjiWidgetState,
  appearance: KanjiWidgetAppearance,
) {
  const entry = state.current ? findKanjiEntry(state.current) : undefined;
  const card = entry ? buildKanjiWidgetCard(entry) : null;

  if (widgetName === KANJI_WIDGET_NAMES.lock) {
    return <KanjiLockWidget card={card} height={height} />;
  }

  const palette = PALETTES[appearance.palette];
  const layout = pickKanjiWidgetLayout(width, height);
  const draw = (mode: 'light' | 'dark') => (
    <KanjiWidget
      card={card}
      learnedCount={state.learned.length}
      layout={layout}
      width={width}
      height={height}
      colors={palette[mode]}
    />
  );

  // 'system': se mandan los dos y Android elige según el modo del teléfono.
  if (appearance.themeMode === 'system') return { light: draw('light'), dark: draw('dark') };
  return draw(appearance.themeMode);
}

export async function kanjiWidgetTaskHandler({
  widgetInfo,
  widgetAction,
  clickAction,
  renderWidget,
}: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED') return;
  // OPEN_APP lo resuelve el sistema solo; no hay nada que redibujar.
  if (widgetAction === 'WIDGET_CLICK' && clickAction === 'OPEN_APP') return;

  const [stored, appearance] = await Promise.all([loadKanjiWidgetState(), loadKanjiWidgetAppearance()]);
  const today = localDayString(new Date());
  const state = applyAction(stored, widgetAction === 'WIDGET_CLICK' ? clickAction : undefined, today);
  if (state !== stored) saveKanjiWidgetState(state);

  renderWidget(renderKanjiWidget(widgetInfo.widgetName, widgetInfo.width, widgetInfo.height, state, appearance));
}
