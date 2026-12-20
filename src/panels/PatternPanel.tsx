import { TABLE_ROW_H, TABLE_THEAD_H, type TableColumn } from "@common/components/BaseTable";
import { PagedTable, staticNav } from "@common/components/PagedTable";
import { Chip, StatusBadge } from "@common/components/StatusBadge";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { useThemeStore } from "@common/stores/themeStore";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Panel, PanelHead } from "../components/Panel";
import { ScheduleLine } from "../components/ScheduleLine";
import { LOG_RESULT, LOG_TRIGGER, REQUEST_POLL_MS, REQUEST_STATUS } from "../constants";
import { useLoadError } from "../hooks/useLoadError";
import { getSchedule, listLogs, listRequests } from "../services/updateService";
import type { LogItem, PatternRequestItem, ScheduleStatus } from "../types/deploy";
import { logCause, requesterLabel } from "../utils/cause";
import { diffInputs, photonChange } from "../utils/inputsDiff";
import { shortTime } from "../utils/time";

/** 패턴 카드(머리 44 + 시각 줄 52 + 마지막 요청 줄 40 + 테두리) · 카드 사이 · 표 카드(테두리 · 머리 띠 · 표 머리 · 아래 줄) · 머리 띠 · 바닥글 · 본문 여백 */
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + (44 + 52 + 40 + 2) + 16 +
  LAYOUT.TABLE_BLOCK_BORDER_Y + 44 + TABLE_THEAD_H + LAYOUT.PAGINATION_H;

/** 배포 현황 오른쪽 — 패턴: 정기 배포 시각 · 마지막 빌드 요청 · 최근 패턴 배포. 보기만 한다(요청은 패턴 빌드 화면). */
export function PatternPanel() {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const size = useFixedPageSize({ overhead: OVERHEAD, rowHeight: TABLE_ROW_H, minSize: 3 });
  const [schedule, setSchedule] = useState<ScheduleStatus | null>(null);
  const [last, setLast] = useState<PatternRequestItem | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { error: loadError, track } = useLoadError();

  const load = useCallback(() => {
    getSchedule()
      .then(setSchedule)
      .catch(() => setSchedule(null));
    listRequests(undefined, undefined, 1)
      .then((p) => {
        setLast(p.items[0] ?? null);
        setActiveId(p.active_id);
      })
      .catch(() => {});
    track(listLogs({ kind: "pattern" }, undefined, undefined, size))
      .then((p) => setLogs(p.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [track, size]);
  useEffect(load, [load]);

  // 빌드 요청이 진행 중이면 15초마다 다시 읽는다(행은 유지 — 덮어쓰기만)
  useEffect(() => {
    if (activeId === null) return;
    const t = window.setInterval(load, REQUEST_POLL_MS);
    return () => window.clearInterval(t);
  }, [activeId, load]);

  const columns: TableColumn<LogItem>[] = [
    { key: "logged_at", label: "시각", width: "104px", muted: true, render: (l) => shortTime(l.logged_at) },
    {
      key: "cause",
      label: "계기",
      render: (l) => (
        <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
          <Chip>{LOG_TRIGGER[l.trigger]}</Chip>
          {l.trigger === 3 && <span style={{ fontSize: theme.fontSize.sm, color: c.textSecondary, overflow: "hidden", textOverflow: "ellipsis" }}>{logCause(l)}</span>}
        </span>
      ),
    },
    {
      key: "photon",
      label: "photon",
      width: "128px",
      render: (l) => {
        const v = photonChange(diffInputs(l.inputs, l.prev_inputs, l.logged_at));
        return v ? <span style={{ fontFamily: "monospace" }}>{v}</span> : <span style={{ color: c.textMuted }}>-</span>;
      },
    },
    {
      key: "result",
      label: "결과",
      width: "100px",
      render: (l) => <StatusBadge meta={LOG_RESULT[l.result]} title={l.reason ?? undefined} />,
    },
  ];

  const linkStyle = { color: c.primarySoftText, fontSize: theme.fontSize.sm, textDecoration: "none", whiteSpace: "nowrap" as const };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px", minWidth: 0, minHeight: 0 }}>
      <Panel label="패턴" guide="update-pattern">
        <PanelHead title="패턴" note="ptnbuild 빌드 · QC → postmark 배포" />
        <div style={{ height: "52px", display: "flex", alignItems: "center", padding: "0 16px" }}>
          <ScheduleLine schedule={schedule} />
        </div>
        <div
          style={{
            height: "40px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "0 16px 6px",
            fontSize: theme.fontSize.sm,
            color: c.textSecondary,
            whiteSpace: "nowrap",
            minWidth: 0,
          }}
        >
          {last ? (
            <>
              {activeId !== null ? "빌드 · 배포 요청" : "마지막 빌드 · 배포 요청"} #{last.id}
              <StatusBadge meta={REQUEST_STATUS[last.status]} />
              <span style={{ color: c.textMuted, overflow: "hidden", textOverflow: "ellipsis" }}>
                {shortTime(last.done_at ?? last.created_at)} · {requesterLabel(last.requested_by)}
              </span>
            </>
          ) : (
            <span style={{ color: c.textMuted }}>빌드 · 배포 요청이 아직 없습니다</span>
          )}
          <Link to="/pattern-build" style={{ ...linkStyle, marginLeft: "auto" }}>
            패턴 빌드 화면 ›
          </Link>
        </div>
      </Panel>
      <PagedTable
        guide="update-recent"
        dense
        nav={staticNav(logs, loading)}
        columns={columns}
        rowKey={(l) => l.id}
        empty="패턴 배포 기록이 없습니다."
        error={loadError}
        onRetry={load}
        toolbar={<PanelHead title="최근 패턴 배포" note="정기 · 수동 — 배포 기록의 패턴 탭과 같은 목록" />}
        summary={
          <span>
            최근 <b style={{ color: c.text, fontWeight: 600 }}>{logs.length}</b>건
          </span>
        }
        footerExtra={
          <Link to="/logs" style={linkStyle}>
            배포 기록에서 전체 보기 ›
          </Link>
        }
      />
    </div>
  );
}
