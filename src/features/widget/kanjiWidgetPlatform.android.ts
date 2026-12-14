// Android: registra el widget de kanji y permite redibujarlo desde la app.
import { registerWidgetTaskHandler, requestWidgetUpdate } from 'react-native-android-widget';

import { KanjiWidgetAppearance, loadKanjiWidgetState } from './kanjiWidgetStore';
import { KANJI_WIDGET_NAMES, kanjiWidgetTaskHandler, renderKanjiWidget } from './widgetTaskHandler';

export function registerKanjiWidget() {
  registerWidgetTaskHandler(kanjiWidgetTaskHandler);
}

// Redibuja los widgets puestos con la apariencia que recibe (la de Perfil, recién
// elegida: el archivo de ajustes puede no estar escrito todavía). Sin widgets en
// pantalla no hace nada.
export async function refreshKanjiWidgets(appearance: KanjiWidgetAppearance) {
  try {
    const state = await loadKanjiWidgetState();
    await Promise.all(
      Object.values(KANJI_WIDGET_NAMES).map((widgetName) =>
        requestWidgetUpdate({
          widgetName,
          renderWidget: (info) => renderKanjiWidget(widgetName, info.width, info.height, state, appearance),
        }),
      ),
    );
  } catch {
    // Sin módulo nativo (Expo Go, dev client viejo): nada que hacer.
  }
}
