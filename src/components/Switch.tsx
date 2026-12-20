import { useThemeStore } from "@common/stores/themeStore";

/** 켜고 끄는 스위치 + 옆 글자(켜짐 · 꺼짐). 누르면 바로 바뀌지 않고 onToggle 이 확인 창을 연다 */
export function Switch({ on, label, onToggle }: { on: boolean; label: string; onToggle: () => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: 0, border: 0, background: "none", cursor: "pointer", fontSize: theme.fontSize.sm, color: on ? c.text : c.textMuted }}
    >
      <span aria-hidden style={{ position: "relative", width: "32px", height: "18px", borderRadius: "999px", background: on ? c.primary : c.borderStrong, transition: "background .15s" }}>
        <span style={{ position: "absolute", top: "2px", left: on ? "16px" : "2px", width: "14px", height: "14px", borderRadius: "50%", background: "#fff", boxShadow: "0 1px 2px rgba(0,0,0,.2)", transition: "left .15s" }} />
      </span>
      {on ? "켜짐" : "꺼짐"}
    </button>
  );
}
