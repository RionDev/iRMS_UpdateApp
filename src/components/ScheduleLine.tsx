import { StatusBadge } from "@common/components/StatusBadge";
import { useThemeStore } from "@common/stores/themeStore";
import type { ScheduleStatus } from "../types/deploy";

/** '정기 배포 11:30 · [오늘 11:31 배포함]' — 배포 현황 · 패턴 빌드가 같이 쓴다. 시각은 데몬 정책 NpPostmark.DEPLOY_TIME */
export function ScheduleLine({ schedule }: { schedule: ScheduleStatus | null }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const done = schedule?.today_schedule_deployed_at;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "12px", whiteSpace: "nowrap" }}>
      <span style={{ fontSize: theme.fontSize.base, fontWeight: 600, color: c.text }}>정기 배포</span>
      <span
        title="데몬 정책 NpPostmark.DEPLOY_TIME — 이 시각부터 30분 안에 하루 한 번"
        style={{ fontFamily: "monospace", fontSize: "20px", fontWeight: 600, color: c.text, letterSpacing: ".02em" }}
      >
        {schedule?.deploy_time ?? "-"}
      </span>
      {schedule?.error ? (
        <StatusBadge tone="danger" title={schedule.error}>시각을 못 읽음</StatusBadge>
      ) : done ? (
        <StatusBadge tone="success">오늘 {done.slice(11, 16)} 배포함</StatusBadge>
      ) : (
        <StatusBadge tone="muted">오늘 아직 안 함</StatusBadge>
      )}
    </span>
  );
}
