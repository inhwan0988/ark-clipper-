/**
 * 제목/채널명 등 burn-in 텍스트의 줄바꿈 로직.
 * 미리보기(React DOM)와 실제 mp4 출력(ffmpeg drawtext) 양쪽에서 동일하게 사용해
 * 사용자가 본 줄바꿈과 실제 출력의 줄바꿈을 보장한다.
 */

/** 텍스트의 시각적 너비 — 한글/전각=1.0, 공백=0.4, 영문/기타=0.55 */
export function visualWidthUnits(s: string): number {
  let w = 0;
  for (const ch of s) {
    if (ch === ' ') w += 0.4;
    else if (/[ㄱ-ㆎ가-힣一-鿿぀-ヿ]/.test(ch)) w += 1.0;
    else w += 0.55;
  }
  return w;
}

/** 제목 글자별 색 구간. start(포함)~end(제외)는 원본 텍스트(개행 포함) index 기준. color는 6자리 hex(# 없이). */
export interface TitleColorRun {
  start: number;
  end: number;
  color: string;
}

/** 한 줄을 구성하는 동일 색 조각 (글자별 색 렌더용). */
export interface ColoredPiece {
  text: string;
  color: string;
}

/** 색 정보를 가진 글자 — 내부 줄바꿈 계산용. */
interface CChar {
  ch: string;
  color: string;
}

function trimCC(chars: CChar[]): CChar[] {
  let s = 0;
  let e = chars.length;
  while (s < e && chars[s].ch === ' ') s++;
  while (e > s && chars[e - 1].ch === ' ') e--;
  return chars.slice(s, e);
}

/** [ \t]+ → 단일 공백 + 양끝 trim (splitTitleLines와 동일 규칙), 단 색 정보 보존. */
function normalizeCC(chars: CChar[]): CChar[] {
  const out: CChar[] = [];
  let prevWs = false;
  for (const c of chars) {
    const isWs = c.ch === ' ' || c.ch === '\t';
    if (isWs) {
      if (!prevWs) out.push({ ch: ' ', color: c.color });
      prevWs = true;
    } else {
      out.push(c);
      prevWs = false;
    }
  }
  return trimCC(out);
}

function ccWidth(chars: CChar[]): number {
  let w = 0;
  for (const c of chars) w += visualWidthUnits(c.ch);
  return w;
}

/**
 * splitTitleLines의 색 인식 버전 — 줄별 CChar 배열을 반환.
 * 줄바꿈 규칙은 splitTitleLines와 100% 동일해야 미리보기/출력이 일치한다.
 */
function splitColoredCC(
  text: string,
  maxUnits: number,
  colorAt: (i: number) => string,
): CChar[][] {
  const raw = (text ?? '').replace(/\r\n/g, '\n');
  if (!raw.trim()) return [];

  // 원본 index → 색 매핑 (UTF-16 단위 — textarea selection과 일치)
  const all: CChar[] = [];
  for (let i = 0; i < raw.length; i++) all.push({ ch: raw[i], color: colorAt(i) });

  // 수동 줄바꿈(\n) 보존
  const manualLines: CChar[][] = [];
  let cur: CChar[] = [];
  for (const c of all) {
    if (c.ch === '\n') {
      manualLines.push(cur);
      cur = [];
    } else {
      cur.push(c);
    }
  }
  manualLines.push(cur);

  const out: CChar[][] = [];
  for (const manual of manualLines) {
    const line = normalizeCC(manual);
    if (line.length === 0) {
      out.push([]); // 빈 줄 유지
      continue;
    }
    if (ccWidth(line) <= maxUnits) {
      out.push(line);
      continue;
    }
    let remaining = line;
    while (ccWidth(remaining) > maxUnits) {
      let breakPoint = -1;
      let acc = 0;
      let lastSpace = -1;
      for (let i = 0; i < remaining.length; i++) {
        acc += visualWidthUnits(remaining[i].ch);
        if (remaining[i].ch === ' ') lastSpace = i;
        if (acc > maxUnits) {
          breakPoint = lastSpace >= 0 ? lastSpace : i;
          break;
        }
      }
      if (breakPoint < 0) break;
      out.push(trimCC(remaining.slice(0, breakPoint)));
      remaining = trimCC(remaining.slice(breakPoint));
    }
    if (remaining.length) out.push(remaining);
  }
  return out;
}

/**
 * 한글 친화 줄바꿈.
 * maxUnits = boxWidth / fontSize (한 줄에 들어가는 visualWidth 단위).
 * 단어/공백 단위로 끊고, 안 되면 글자 단위로 강제 break.
 */
export function splitTitleLines(text: string, maxUnits: number): string[] {
  return splitColoredCC(text, maxUnits, () => '').map((line) =>
    line.map((c) => c.ch).join(''),
  );
}

/**
 * 줄바꿈 + 글자별 색을 함께 계산.
 * 미리보기(React span)와 출력(ASS \c 태그) 양쪽이 동일한 줄/색을 쓰도록 단일 소스.
 * @param runs 원본 텍스트 index 기준 색 구간. 없으면 전부 baseColor.
 * @param baseColor 구간에 속하지 않은 글자의 기본색 (6자리 hex, # 없이).
 */
export function buildColoredTitleLines(
  text: string,
  maxUnits: number,
  runs: TitleColorRun[] | undefined,
  baseColor: string,
  maxLines = 3,
): ColoredPiece[][] {
  const base = (baseColor || 'FFFFFF').replace(/^#/, '').toUpperCase();
  const colorAt = (i: number): string => {
    if (runs) {
      for (const r of runs) {
        if (i >= r.start && i < r.end) {
          return (r.color || base).replace(/^#/, '').toUpperCase();
        }
      }
    }
    return base;
  };
  const lines = splitColoredCC(text, maxUnits, colorAt).slice(0, maxLines);
  return lines.map((line) => {
    const pieces: ColoredPiece[] = [];
    for (const c of line) {
      const last = pieces[pieces.length - 1];
      if (last && last.color === c.color) last.text += c.ch;
      else pieces.push({ text: c.ch, color: c.color });
    }
    return pieces;
  });
}

/**
 * 색 구간 배열에 [start,end) 구간을 color로 칠한 새 배열을 반환 (겹침 처리 + 인접 동일색 병합).
 * 글자 선택 → 색 적용 UI에서 사용.
 */
export function mergeColorRun(
  runs: TitleColorRun[],
  start: number,
  end: number,
  color: string,
): TitleColorRun[] {
  if (end <= start) return runs;
  const hex = color.replace(/^#/, '').toUpperCase();
  const out: TitleColorRun[] = [];
  for (const r of runs) {
    if (r.end <= start || r.start >= end) {
      out.push(r);
      continue;
    }
    // 겹치는 구간을 잘라내고 바깥쪽만 보존
    if (r.start < start) out.push({ ...r, end: start });
    if (r.end > end) out.push({ ...r, start: end });
  }
  out.push({ start, end, color: hex });
  out.sort((a, b) => a.start - b.start);
  // 인접 + 동일색 병합
  const merged: TitleColorRun[] = [];
  for (const r of out) {
    const last = merged[merged.length - 1];
    if (last && last.end === r.start && last.color === r.color) last.end = r.end;
    else merged.push({ ...r });
  }
  return merged;
}

/** 텍스트 길이 변경 시 색 구간을 새 길이에 맞게 잘라내고 빈 구간 제거. */
export function clampColorRuns(
  runs: TitleColorRun[] | undefined,
  textLength: number,
): TitleColorRun[] {
  if (!runs || runs.length === 0) return [];
  return runs
    .map((r) => ({
      ...r,
      start: Math.max(0, Math.min(r.start, textLength)),
      end: Math.max(0, Math.min(r.end, textLength)),
    }))
    .filter((r) => r.end > r.start);
}

/** boxWidth(1080 기준) + fontSize에서 한 줄 maxUnits 계산 */
export function maxUnitsForBox(boxWidth: number, fontSize: number): number {
  return Math.max(3, (boxWidth * 0.98) / fontSize);
}

/**
 * CSS font-family.
 * Pretendard는 앱에 번들된 ttf (@font-face로 로드)이며 ffmpeg drawtext와 동일 파일 사용.
 * 다른 폰트도 시스템에 따라 fallback.
 */
export function osAwareCssFontFamily(fontName: string): string {
  // Pretendard는 앱 번들 폰트 — 모든 OS에서 동일하게 작동
  if (fontName === 'Pretendard') {
    return '"Pretendard", sans-serif';
  }
  if (typeof navigator === 'undefined') return `"${fontName}", "Pretendard", sans-serif`;
  const isMac = /Mac/i.test(navigator.platform || '') || /Mac/i.test(navigator.userAgent || '');
  if (isMac) {
    const macMap: Record<string, string> = {
      'Malgun Gothic': '"Apple SD Gothic Neo", "Pretendard", sans-serif',
      '맑은 고딕': '"Apple SD Gothic Neo", "Pretendard", sans-serif',
      Standard: 'Helvetica, Arial, sans-serif',
    };
    return macMap[fontName] || `"${fontName}", "Pretendard", "Apple SD Gothic Neo", sans-serif`;
  }
  return `"${fontName}", "Pretendard", "Malgun Gothic", sans-serif`;
}
