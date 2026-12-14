// El widget de kanji (Android). Mismo lenguaje 版画 Hanga que la app: tarjeta washi con
// contorno de tinta, el kanji en Klee One sobre una baldosa con sombra dura y el solcito
// 朱 de adorno. Se adapta al lugar que le da el launcher (`pickKanjiWidgetLayout`).
// Diseño: canvas "Widget de kanji · Kanami" (claude.ai/artifact/J6cQZXVwFqG4mC2rg3g3WU).
//
// Única acción: ↻ (otro kanji). Marcar como aprendido se hace desde la app, a propósito:
// un botón más le comía lugar a la lectura.
//
// Se dibuja con los primitives de react-native-android-widget (no son Views de RN): no
// hay `position: absolute` ni `box-shadow`, así que la sombra dura es una capa de tinta
// corrida debajo (OverlapWidget) y el solcito va con márgenes.

import {
  ColorProp,
  FlexWidget,
  OverlapWidget,
  SvgWidget,
  TextWidget,
} from 'react-native-android-widget';

import { ThemeColors } from '../../theme/theme';
import {
  KanjiWidgetCard,
  KanjiWidgetLayout,
  layoutHighlightedLines,
  splitHighlight,
  TextSegment,
} from './kanjiWidgetEngine';

// Nombres de los .ttf que copia el config plugin (app.json → fonts).
const GLYPH = 'KleeOne_600SemiBold';
const UI = 'ZenMaruGothic_900Black';
const BODY = 'ZenMaruGothic_500Medium';

export const KANJI_WIDGET_REFRESH = 'KANJI_REFRESH';

type Palette = {
  bg: ColorProp;
  tile: ColorProp;
  ink: ColorProp;
  sub: ColorProp;
  muted: ColorProp;
  line: ColorProp;
  hair: ColorProp;
  accent: ColorProp;
  accentInk: ColorProp;
};

const c = (value: string) => value as ColorProp;

function toWidgetPalette(colors: ThemeColors): Palette {
  return {
    bg: c(colors.card),
    tile: c(colors.background),
    ink: c(colors.textPrimary),
    sub: c(colors.textSecondary),
    muted: c(colors.textMuted),
    line: c(colors.line),
    hair: c(colors.hair),
    accent: c(colors.accent),
    accentInk: c(colors.accentInk),
  };
}

// ── Piezas ───────────────────────────────────────────────────────────────────

function Label({
  text,
  size,
  color,
  font = GLYPH,
  maxLines = 1,
  align,
  fit = false,
}: {
  text: string;
  size: number;
  color: ColorProp;
  font?: string;
  maxLines?: number;
  align?: 'left' | 'center' | 'right';
  fit?: boolean;
}) {
  return (
    <TextWidget
      text={text}
      maxLines={maxLines}
      truncate="END"
      allowFontScaling={false}
      style={{ fontSize: size, fontFamily: font, color, textAlign: align, adjustsFontSizeToFit: fit }}
    />
  );
}

// Superficie Hanga: contorno de tinta + sombra dura (capa de tinta corrida `offset`).
function InkBox({
  size,
  radius,
  offset,
  fill,
  p,
  clickAction,
  children,
}: {
  size: number;
  radius: number;
  offset: number;
  fill: ColorProp;
  p: Palette;
  clickAction?: string;
  children?: React.ReactNode;
}) {
  return (
    <OverlapWidget style={{ width: size + offset, height: size + offset }} clickAction={clickAction}>
      <FlexWidget
        style={{
          width: size,
          height: size,
          marginLeft: offset,
          marginTop: offset,
          borderRadius: radius,
          backgroundColor: p.line,
        }}
      />
      <FlexWidget
        clickAction={clickAction}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth: 2,
          borderColor: p.line,
          backgroundColor: fill,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        {children}
      </FlexWidget>
    </OverlapWidget>
  );
}

function KanjiTile({ char, size, p }: { char: string; size: number; p: Palette }) {
  const big = size >= 180;
  const offset = big ? 4 : size >= 90 ? 3 : 2;
  const radius = big ? 18 : size >= 90 ? 16 : 12;
  const dot = Math.round(size * 0.08);
  const inset = Math.round(size * 0.07);
  return (
    <OverlapWidget style={{ width: size + offset, height: size + offset }}>
      <InkBox size={size} radius={radius} offset={offset} fill={p.tile} p={p}>
        <Label text={char} size={Math.round(size * 0.69)} color={p.ink} />
      </InkBox>
      {size >= 90 ? (
        <FlexWidget
          style={{
            width: dot,
            height: dot,
            borderRadius: dot / 2,
            backgroundColor: p.accent,
            marginLeft: size - dot - inset,
            marginTop: inset,
          }}
        />
      ) : null}
    </OverlapWidget>
  );
}

function refreshSvg(color: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/></svg>`;
}

// ↻ otro kanji.
function RefreshButton({ p, size = 32 }: { p: Palette; size?: number }) {
  const big = size >= 44;
  const icon = Math.round(size * (big ? 0.46 : 0.5));
  return (
    <InkBox size={size} radius={big ? 12 : 10} offset={big ? 3 : 2} fill={p.bg} p={p} clickAction={KANJI_WIDGET_REFRESH}>
      <SvgWidget svg={refreshSvg(p.ink)} style={{ width: icon, height: icon }} />
    </InkBox>
  );
}

// "訓 やま": la marca chica en bermellón y la lectura grande. Con `stretch` ocupa el
// ancho de su columna y la lectura se achica si no entra (sin `stretch` no tiene un
// ancho contra el cual achicarse).
function Reading({
  mark,
  text,
  size,
  p,
  stretch = false,
}: {
  mark: string;
  text: string;
  size: number;
  p: Palette;
  stretch?: boolean;
}) {
  return (
    <FlexWidget
      style={{ flexDirection: 'row', alignItems: 'center', flexGap: 6, ...(stretch ? { width: 'match_parent' as const } : {}) }}
    >
      <Label text={mark} size={Math.round(size * 0.6)} color={p.accentInk} />
      {stretch ? (
        <FlexWidget style={{ flex: 1 }}>
          <Label text={text} size={size} color={p.ink} fit />
        </FlexWidget>
      ) : (
        <Label text={text} size={size} color={p.ink} fit />
      )}
    </FlexWidget>
  );
}

// Las dos lecturas, una debajo de la otra: la japonesa (訓) arriba, la china (音) abajo.
// `short`: solo la lectura principal de cada una (2×2, donde no hay ancho para achicar).
function Readings({
  card,
  size,
  p,
  stretch,
  short = false,
}: {
  card: KanjiWidgetCard;
  size: number;
  p: Palette;
  stretch?: boolean;
  short?: boolean;
}) {
  // Siempre dentro de un FlexWidget: la librería NO soporta Fragments (`<>`); un componente
  // que devuelve uno rompe el render entero y el widget queda vacío (v1.18.1).
  return (
    <FlexWidget
      style={{
        flexDirection: 'column',
        alignItems: stretch ? 'flex-start' : 'center',
        flexGap: 2,
        ...(stretch ? { width: 'match_parent' as const } : {}),
      }}
    >
      <Reading mark="訓" text={short ? card.kunFirst : card.kun} size={size} p={p} stretch={stretch} />
      <Reading mark="音" text={short ? card.onFirst : card.on} size={size} p={p} stretch={stretch} />
    </FlexWidget>
  );
}

// Significado + ↻ en la misma línea (M y 4×4).
function MeaningRow({ card, size, p }: { card: KanjiWidgetCard; size: number; p: Palette }) {
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'flex-start', flexGap: 8 }}>
      <FlexWidget style={{ flex: 1 }}>
        <Label text={card.meaning} size={size} color={p.ink} font={UI} maxLines={2} />
      </FlexWidget>
      <RefreshButton p={p} />
    </FlexWidget>
  );
}

// Un renglón con el kanji en bermellón: varios textos en fila (no hay spans).
function HighlightLine({ segments, size, p }: { segments: TextSegment[]; size: number; p: Palette }) {
  return (
    <FlexWidget style={{ flexDirection: 'row' }}>
      {segments.map((segment, index) => (
        <Label key={index} text={segment.text} size={size} color={segment.highlight ? p.accentInk : p.ink} />
      ))}
    </FlexWidget>
  );
}

// Cuántos renglones ocupa la oración en `width` dp (para decidir si entran las palabras).
function sentenceLines(card: KanjiWidgetCard, size: number, width: number) {
  return layoutHighlightedLines(card.sentence.jp, card.char, Math.floor(width / size));
}

function Sentence({
  card,
  p,
  size,
  width,
  kanaSize,
  esSize,
}: {
  card: KanjiWidgetCard;
  p: Palette;
  size: number;
  width: number;
  kanaSize: number;
  esSize: number;
}) {
  return (
    <FlexWidget style={{ flexDirection: 'column', flexGap: 2, width: 'match_parent' }}>
      {sentenceLines(card, size, width).map((segments, index) => (
        <HighlightLine key={index} segments={segments} size={size} p={p} />
      ))}
      {card.sentence.kana ? <Label text={card.sentence.kana} size={kanaSize} color={p.muted} maxLines={2} /> : null}
      <Label text={card.sentence.es} size={esSize} color={p.sub} font={BODY} maxLines={2} />
    </FlexWidget>
  );
}

// Una palabra donde aparece el kanji: 富士山 (山 pintado), ふじさん, monte Fuji.
function Word({
  word,
  char,
  p,
  size,
  inlineKana,
}: {
  word: KanjiWidgetCard['words'][number];
  char: string;
  p: Palette;
  size: number;
  inlineKana: boolean;
}) {
  return (
    <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 4 }}>
        <HighlightLine segments={splitHighlight(word.jp, char)} size={size} p={p} />
        {inlineKana ? <Label text={word.kana} size={13} color={p.muted} /> : null}
      </FlexWidget>
      {inlineKana ? null : <Label text={word.kana} size={14} color={p.muted} />}
      <Label text={word.es} size={inlineKana ? 14 : 15} color={p.sub} font={BODY} />
    </FlexWidget>
  );
}

function Frame({ p, children, padding }: { p: Palette; children: React.ReactNode; padding: number }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        width: 'match_parent',
        height: 'match_parent',
        backgroundColor: p.bg,
        borderWidth: 2,
        borderColor: p.line,
        borderRadius: 24,
        padding,
      }}
    >
      {children}
    </FlexWidget>
  );
}

// ── Disposiciones ────────────────────────────────────────────────────────────

type Props = {
  card: KanjiWidgetCard | null;
  learnedCount: number;
  layout: KanjiWidgetLayout;
  width: number;
  height: number;
  colors: ThemeColors;
};

export function KanjiWidget({ card, learnedCount, layout, width, height, colors }: Props) {
  const p = toWidgetPalette(colors);
  // Lo que queda adentro del contorno (2dp por lado).
  const innerW = width - 4;
  const innerH = height - 4;

  if (!card) return <AllLearned p={p} learnedCount={learnedCount} />;

  if (layout === 'row') {
    // Finito (4×1): kanji · [significado / 訓 / 音] · ↻. Lo único que se estira es la
    // columna del medio: el kanji y el ↻ tienen ancho fijo y nunca quedan afuera.
    // (Antes 音 y 訓 iban en columnas de ancho fijo: a ~260dp no entraban, el
    // significado se achicaba a cero y el ↻ quedaba fuera del widget.)
    const line = Math.max(12, Math.min(19, Math.floor((innerH - 10) / 3 / 1.4)));
    const threeLines = innerH >= 64;
    const reading = threeLines ? line : Math.max(12, Math.min(19, Math.floor((innerH - 8) / 2 / 1.4)));
    const tile = Math.min(58, innerH - 20);
    const showTile = innerW >= 200 && tile >= 36;
    return (
      <Frame p={p} padding={0}>
        <FlexWidget
          style={{
            width: 'match_parent',
            height: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            flexGap: 12,
            paddingLeft: 12,
            paddingRight: 12,
          }}
        >
          {showTile ? <KanjiTile char={card.char} size={tile} p={p} /> : null}
          <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
            {threeLines ? (
              <Label text={card.meaning} size={line + 2} color={p.ink} font={UI} fit />
            ) : null}
            <Readings card={card} size={reading} p={p} stretch />
          </FlexWidget>
          <RefreshButton p={p} />
        </FlexWidget>
      </Frame>
    );
  }

  if (layout === 'small') {
    // 2×2: kanji, significado y las dos lecturas; el ↻ en la esquina de arriba a la
    // derecha. El kanji nunca es más ancho que el hueco que dejan los dos márgenes del
    // botón, así no se pisan.
    const button = 30;
    const buttonBox = button + 2;
    const inset = 10;
    const reading = 15;
    const meaning = 18;
    const textH = meaning * 1.35 + 2 * reading * 1.4 + 3 * 2;
    const glyph = Math.round(
      Math.max(36, Math.min(84, (innerH - 2 * inset - textH) / 1.35, innerW - 2 * (buttonBox + inset + 4))),
    );
    return (
      <OverlapWidget style={{ width: 'match_parent', height: 'match_parent' }} clickAction="OPEN_APP">
        <Frame p={p} padding={inset}>
          <FlexWidget
            style={{
              width: 'match_parent',
              height: 'match_parent',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              flexGap: 2,
            }}
          >
            <Label text={card.char} size={glyph} color={p.ink} />
            <Label text={card.meaning} size={meaning} color={p.ink} font={UI} align="center" fit />
            <Readings card={card} size={reading} p={p} short />
          </FlexWidget>
        </Frame>
        <FlexWidget style={{ marginLeft: width - buttonBox - inset, marginTop: inset }}>
          <RefreshButton p={p} size={button} />
        </FlexWidget>
      </OverlapWidget>
    );
  }

  if (layout === 'medium') {
    // 4×2, el más usado: baldosa + significado (con ↻) + 音/訓 grandes.
    const tile = Math.round(Math.min(140, innerH - 28 - 3, innerW * 0.4));
    return (
      <Frame p={p} padding={0}>
        <FlexWidget
          style={{
            width: 'match_parent',
            height: 'match_parent',
            flexDirection: 'row',
            alignItems: 'center',
            flexGap: 18,
            paddingHorizontal: 14,
          }}
        >
          <KanjiTile char={card.char} size={tile} p={p} />
          <FlexWidget style={{ flex: 1, flexDirection: 'column', flexGap: 8 }}>
            <MeaningRow card={card} size={27} p={p} />
            <Readings card={card} size={25} p={p} stretch />
          </FlexWidget>
        </FlexWidget>
      </Frame>
    );
  }

  if (layout === 'large') {
    // 4×4: lo del 4×2 arriba, la oración (con el kanji pintado) y, si entran, dos
    // palabras donde aparece.
    const tile = Math.round(Math.min(132, innerW * 0.38));
    const contentW = innerW - 36;
    const lines = sentenceLines(card, 20, contentW).length;
    const used = 36 + tile + 3 + 12 * 3 + 2 + lines * 28 + (card.sentence.kana ? 22 : 0) + 24;
    const showWords = card.words.length > 0 && innerH - used >= 12 + 66;
    return (
      <Frame p={p} padding={18}>
        <FlexWidget style={{ width: 'match_parent', height: 'match_parent', flexDirection: 'column', flexGap: 12 }}>
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 18 }}>
            <KanjiTile char={card.char} size={tile} p={p} />
            <FlexWidget style={{ flex: 1, flexDirection: 'column', flexGap: 8 }}>
              <MeaningRow card={card} size={27} p={p} />
              <Readings card={card} size={26} p={p} stretch />
            </FlexWidget>
          </FlexWidget>
          <FlexWidget style={{ width: 'match_parent', height: 2, backgroundColor: p.hair }} />
          <Sentence card={card} p={p} size={20} width={contentW} kanaSize={14} esSize={16} />
          {showWords ? (
            <FlexWidget
              style={{
                width: 'match_parent',
                flexDirection: 'row',
                flexGap: 12,
                paddingVertical: 9,
                paddingHorizontal: 12,
                borderRadius: 12,
                borderWidth: 2,
                borderColor: p.hair,
                backgroundColor: p.tile,
              }}
            >
              {card.words.map((word) => (
                <Word key={word.jp} word={word} char={card.char} p={p} size={20} inlineKana />
              ))}
            </FlexWidget>
          ) : null}
        </FlexWidget>
      </Frame>
    );
  }

  // full: pantalla completa (o casi). Todo centrado y más grande; ↻ arriba a la derecha.
  // 0.27 del alto: las dos lecturas van apiladas (訓 arriba, 音 abajo) y ocupan un renglón más.
  const tile = Math.round(Math.min(216, innerW - 120, innerH * 0.27));
  return (
    <Frame p={p} padding={20}>
      <FlexWidget
        style={{ width: 'match_parent', height: 'match_parent', flexDirection: 'column', alignItems: 'center' }}
      >
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'flex-end' }}>
          <RefreshButton p={p} size={44} />
        </FlexWidget>
        <KanjiTile char={card.char} size={tile} p={p} />
        <FlexWidget style={{ height: 20 }} />
        <Label text={card.meaning} size={34} color={p.ink} font={UI} align="center" maxLines={2} />
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'center', flexGap: 4, marginTop: 12 }}>
          <Readings card={card} size={28} p={p} />
        </FlexWidget>
        <FlexWidget style={{ flex: 1 }} />
        {card.words.length > 0 ? (
          <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', flexGap: 12, marginBottom: 12 }}>
            {card.words.map((word) => (
              <FlexWidget
                key={word.jp}
                style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, borderWidth: 2, borderColor: p.hair }}
              >
                <Word word={word} char={card.char} p={p} size={24} inlineKana={false} />
              </FlexWidget>
            ))}
          </FlexWidget>
        ) : null}
        <FlexWidget
          style={{
            width: 'match_parent',
            padding: 18,
            borderRadius: 16,
            borderWidth: 2,
            borderColor: p.hair,
            backgroundColor: p.tile,
          }}
        >
          <Sentence card={card} p={p} size={24} width={innerW - 40 - 40} kanaSize={15} esSize={17} />
        </FlexWidget>
      </FlexWidget>
    </Frame>
  );
}

// Todos marcados como aprendidos (desde la app). Se desmarcan allá.
function AllLearned({ p, learnedCount }: { p: Palette; learnedCount: number }) {
  return (
    <Frame p={p} padding={16}>
      <FlexWidget
        style={{
          width: 'match_parent',
          height: 'match_parent',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          flexGap: 6,
        }}
      >
        <Label text="合格" size={40} color={p.accentInk} />
        <Label text={`Aprendiste los ${learnedCount}`} size={18} color={p.ink} font={UI} align="center" />
      </FlexWidget>
    </Frame>
  );
}

// ── Pantalla de bloqueo ──────────────────────────────────────────────────────
// Sin tarjeta: el kanji va directo sobre el fondo, como el reloj. Blanco con una
// sombra suave para leerse sobre cualquier fondo de pantalla.

const LOCK_INK = c('#FFFFFF');
const LOCK_SUB = c('rgba(255, 255, 255, 0.88)');
const LOCK_SHADOW = c('rgba(0, 0, 0, 0.35)');

function LockLabel({ text, size, color, font = GLYPH }: { text: string; size: number; color: ColorProp; font?: string }) {
  return (
    <TextWidget
      text={text}
      maxLines={1}
      truncate="END"
      allowFontScaling={false}
      style={{
        fontSize: size,
        fontFamily: font,
        color,
        textShadowColor: LOCK_SHADOW,
        textShadowRadius: 4,
        textShadowOffset: { width: 0, height: 1 },
      }}
    />
  );
}

export function KanjiLockWidget({ card, height }: { card: KanjiWidgetCard | null; height: number }) {
  const glyph = Math.round(Math.min(96, height * 0.75));
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        width: 'match_parent',
        height: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        flexGap: 18,
        paddingHorizontal: 8,
      }}
    >
      {/* Sin Fragments: la librería no los soporta (ver Readings). */}
      <LockLabel text={card ? card.char : '合格'} size={glyph} color={LOCK_INK} />
      {card ? (
        <FlexWidget style={{ flex: 1, flexDirection: 'column', flexGap: 4 }}>
          <LockLabel text={card.meaning} size={22} color={LOCK_INK} font={UI} />
          <LockLabel text={`訓 ${card.kun}`} size={17} color={LOCK_SUB} />
          <LockLabel text={`音 ${card.on}`} size={17} color={LOCK_SUB} />
        </FlexWidget>
      ) : null}
    </FlexWidget>
  );
}
