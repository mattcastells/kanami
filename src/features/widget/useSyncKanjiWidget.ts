import { useEffect, useRef } from 'react';

import { useAppSettings } from '../../settings/AppSettingsProvider';
import { refreshKanjiWidgets } from './kanjiWidgetPlatform';

// El widget lleva la paleta y el tema de Perfil: al cambiarlos, se redibuja. El primer
// render no cuenta (son los defaults, antes de leer el archivo); cuando llega lo
// guardado, si difiere, también redibuja.
export function useSyncKanjiWidget() {
  const { settings } = useAppSettings();
  const { palette, themeMode } = settings;
  const firstRef = useRef(true);

  useEffect(() => {
    if (firstRef.current) {
      firstRef.current = false;
      return;
    }
    void refreshKanjiWidgets({ palette, themeMode });
  }, [palette, themeMode]);
}
