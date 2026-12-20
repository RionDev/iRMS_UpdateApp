import { useThemeStore } from "@common/stores/themeStore";
import type { CSSProperties, ReactNode } from "react";

/** 카드 머리 띠 44px — 굵은 이름 + 흐린 설명 + 오른쪽 끝 (표 카드의 `toolbar` 로도 쓴다) */
export function PanelHead({ title, note, right }: { title: string; note?: ReactNode; right?: ReactNode }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  return (
    <div
      style={{
        flex: "0 0 44px",
        display: "flex",
        alignItems: "center",
        gap: "10px",
        padding: "0 16px",
        borderBottom: `1px solid ${c.border}`,
        whiteSpace: "nowrap",
        minWidth: 0,
      }}
    >
      <h3 style={{ margin: 0, fontSize: theme.fontSize.base, fontWeight: 600, color: c.text }}>{title}</h3>
      {note && (
        <span style={{ fontSize: theme.fontSize.sm, color: c.textMuted, overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{note}</span>
      )}
      {right && <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: "8px", fontSize: theme.fontSize.sm }}>{right}</span>}
    </div>
  );
}

/** 표가 아닌 카드 — 테두리 1px, 그림자 없음(공통 규칙: 떠 있는 것만 그림자). 높이는 내용만큼. */
export function Panel({ label, guide, children, style }: { label: string; guide?: string; children: ReactNode; style?: CSSProperties }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  return (
    <section
      aria-label={label}
      data-guide={guide}
      style={{
        flex: "0 0 auto",
        display: "flex",
        flexDirection: "column",
        background: c.surface,
        border: `1px solid ${c.border}`,
        borderRadius: theme.radius.md,
        overflow: "hidden",
        minWidth: 0,
        ...style,
      }}
    >
      {children}
    </section>
  );
}

/** 표 카드 안 거르기 줄 56px — 바꾸는 즉시 반영되는 고르기 칸들 + 오른쪽 끝(새로고침 등). 검색 단추가 있는 줄은 common SearchBar */
export function FilterBar({ children, right, guide }: { children: ReactNode; right?: ReactNode; guide?: string }) {
  const { theme } = useThemeStore();
  return (
    <div
      data-guide={guide}
      style={{
        flex: "0 0 56px",
        display: "flex",
        alignItems: "center",
        gap: "8px",
        padding: "0 16px",
        borderBottom: `1px solid ${theme.colors.border}`,
        minWidth: 0,
      }}
    >
      {children}
      {right && <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: "8px" }}>{right}</span>}
    </div>
  );
}
