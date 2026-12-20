import { useThemeStore } from "@common/stores/themeStore";

/** 바꿀 수 없는 값 표시 — 회색 자물쇠 그림(노란 🔒 이모지 대신). 마우스를 올리면 이유 */
export function LockMark({ reason }: { reason: string }) {
  const { theme } = useThemeStore();
  return (
    <span title={reason} aria-label={`잠김 — ${reason}`} role="img" style={{ display: "inline-flex", verticalAlign: "-2px", marginLeft: "4px", color: theme.colors.textMuted }}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <rect x="4" y="11" width="16" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
    </span>
  );
}
