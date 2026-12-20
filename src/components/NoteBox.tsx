import { Icon } from "@common/components/Icon";
import { useThemeStore } from "@common/stores/themeStore";
import type { ReactNode } from "react";

export type NoteTone = "success" | "danger" | "warning";

/** 창 안 알림 상자 — 확인됨(초록) · 막힘(빨강) · 주의(주황). 문단 글자색만 바꾸던 것을 상자로 */
export function NoteBox({ tone, children }: { tone: NoteTone; children: ReactNode }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const [bg, fg] = {
    success: [c.successSoft, c.successSoftText],
    danger: [c.dangerSoft, c.dangerSoftText],
    warning: [c.warningSoft, c.warningSoftText],
  }[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      style={{
        display: "flex",
        gap: "8px",
        alignItems: "flex-start",
        padding: "10px 12px",
        borderRadius: theme.radius.md,
        background: bg,
        color: fg,
        fontSize: theme.fontSize.sm,
        lineHeight: 1.6,
      }}
    >
      <span style={{ flexShrink: 0, marginTop: "2px" }}>
        <Icon name={tone === "success" ? "check" : "alert"} size={14} />
      </span>
      <div style={{ minWidth: 0, whiteSpace: "pre-line" }}>{children}</div>
    </div>
  );
}
