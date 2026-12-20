import { describe, expect, it } from "vitest";
import { fullTime, shortTime, stepTime } from "./time";

describe("시각 표시", () => {
  it("짧게 · 해까지 · 없으면 -", () => {
    expect(shortTime("2026-11-19 16:51:52")).toBe("11-19 16:51");
    expect(fullTime("2026-11-19 16:51:52")).toBe("2026-11-19 16:51");
    expect(shortTime(null)).toBe("-");
    expect(fullTime(null)).toBe("-");
  });

  it("단계 시각은 요청한 날이면 시:분, 다른 날이면 날짜를 붙인다", () => {
    expect(stepTime("2026-11-19 16:53:05", "2026-11-19 16:51:52")).toBe("16:53");
    expect(stepTime("2026-11-20 00:02:00", "2026-11-19 23:58:00")).toBe("11-20 00:02");
    expect(stepTime(null, "2026-11-19 16:51:52")).toBe("-");
  });
});
