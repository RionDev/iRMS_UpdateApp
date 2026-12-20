import { describe, expect, it } from "vitest";
import { runsLabel } from "./runs";

describe("요청 회차", () => {
  it("모두 같으면 회차 하나", () => {
    expect(runsLabel("PATTERN_PHOTON=2026.11.19.06 PATTERN_ELF=2026.11.19.06 PATTERN_DEX=2026.11.19.06")).toBe("2026.11.19.06");
  });
  it("다르면 photon 회차 + 외", () => {
    expect(runsLabel("PATTERN_ELF=2026.11.19.05 PATTERN_PHOTON=2026.11.19.06")).toBe("2026.11.19.06 외");
  });
  it("없거나 형식이 아니면 null", () => {
    expect(runsLabel(null)).toBeNull();
    expect(runsLabel("")).toBeNull();
    expect(runsLabel("깨진 값")).toBeNull();
  });
});
