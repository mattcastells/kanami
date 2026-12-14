// Persistencia del widget de kanji (widget-kanji.json) y lectura de los ajustes que
// lo tiñen. El widget corre en un headless task de Android, sin providers: lee y
// escribe los archivos directo. Nunca tira: un disco que falla deja el estado vacío.

import { File, Paths } from 'expo-file-system';

import { DEFAULT_PALETTE, isPaletteId, PaletteId, ThemePreference } from '../../theme/theme';
import {
  EMPTY_KANJI_WIDGET_STATE,
  KanjiWidgetState,
  normalizeKanjiWidgetState,
} from './kanjiWidgetEngine';

function getWidgetFile() {
  return new File(Paths.document, 'widget-kanji.json');
}

async function readJson(file: File): Promise<unknown> {
  try {
    if (!file.exists) return null;
    return JSON.parse(await file.text());
  } catch {
    return null;
  }
}

export async function loadKanjiWidgetState(): Promise<KanjiWidgetState> {
  const raw = await readJson(getWidgetFile());
  return raw ? normalizeKanjiWidgetState(raw) : EMPTY_KANJI_WIDGET_STATE;
}

export function saveKanjiWidgetState(state: KanjiWidgetState) {
  try {
    const file = getWidgetFile();
    file.create({ intermediates: true, overwrite: true });
    file.write(JSON.stringify(state), { encoding: 'utf8' });
  } catch {
    // Ignorar fallos de disco: el widget sigue mostrando lo último.
  }
}

export type KanjiWidgetAppearance = { palette: PaletteId; themeMode: ThemePreference };

// Lee solo lo que necesita de app-settings.json (lo escribe AppSettingsProvider).
export async function loadKanjiWidgetAppearance(): Promise<KanjiWidgetAppearance> {
  const raw = (await readJson(new File(Paths.document, 'app-settings.json'))) as Record<string, unknown> | null;
  const themeMode = raw?.themeMode;
  return {
    palette: isPaletteId(raw?.palette) ? raw.palette : DEFAULT_PALETTE,
    themeMode: themeMode === 'dark' || themeMode === 'system' ? themeMode : 'light',
  };
}
