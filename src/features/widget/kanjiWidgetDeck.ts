// Los kanji que puede mostrar el widget. Solo caracteres: la ficha (significado,
// lecturas, oración) sale de `src/data/kanji.ts` vía `kanjiCatalog`, nunca de acá.
//
// Arrancó con la lista N5 de referencia del usuario (79 kanji, 2026-12-14). Para sumar
// uno, agregalo al final: tiene que existir en `src/data/kanji.ts` (si no, se ignora).
export const KANJI_WIDGET_DECK: readonly string[] = [
  ...'一二三四五六七八九十百千万',
  ...'日月火水木金土年時間午今毎半',
  ...'上下中外前後左右東西南北先',
  ...'人男女子父母友名生',
  ...'山川天雨気',
  ...'行来出入見聞読書話食休',
  ...'大小高長白',
  ...'国学校語本円電車何',
];
