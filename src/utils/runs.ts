import { parseInputs } from "./inputs";

/**
 * pattern_request.runs('PATTERN_PHOTON=2026.11.19.06 PATTERN_ELF=…')를 한 칸 글로.
 * 회차가 모두 같으면 그 회차 하나, 다르면 PHOTON 회차 + ' 외'. 비었거나 형식이 아니면 null.
 */
export function runsLabel(runs: string | null): string | null {
  if (!runs) return null;
  const p = parseInputs(runs);
  if (!p.ok || p.pairs.length === 0) return null;
  const values = p.pairs.map(([, v]) => v);
  const photon = p.pairs.find(([k]) => k === "PATTERN_PHOTON")?.[1] ?? values[0];
  return values.every((v) => v === values[0]) ? photon : `${photon} 외`;
}
