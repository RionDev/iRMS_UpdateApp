/** BE 시각('YYYY-MM-DD HH:MM:SS') 표시 — 화면마다 같은 길이로 자른다. 없으면 '-'. */

/** 'MM-DD HH:MM' — 지금 진행을 보는 화면(배포 현황)의 짧은 시각 */
export function shortTime(t: string | null): string {
  return t ? t.slice(5, 16) : "-";
}

/** 'YYYY-MM-DD HH:MM' — 해를 넘어 쌓이는 기록(배포 기록 · 패턴 빌드 요청) */
export function fullTime(t: string | null): string {
  return t ? t.slice(0, 16) : "-";
}

/** 'HH:MM' — 같은 요청 안의 단계 시각. 요청한 날과 다르면 'MM-DD HH:MM' */
export function stepTime(t: string | null, base: string): string {
  if (!t) return "-";
  return t.slice(0, 10) === base.slice(0, 10) ? t.slice(11, 16) : t.slice(5, 16);
}
