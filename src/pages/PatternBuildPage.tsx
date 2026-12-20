import type { GuideConfig } from "@common/components/GuideTour";
import { TABLE_ROW_H, TABLE_THEAD_H, type TableColumn } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { ConfirmModal } from "@common/components/ConfirmModal";
import { PagedTable } from "@common/components/PagedTable";
import { StatusBadge } from "@common/components/StatusBadge";
import { useFeatures } from "@common/hooks/useFeatures";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useThemeStore } from "@common/stores/themeStore";
import { useCallback, useEffect, useRef, useState } from "react";
import { PageShell } from "../components/PageShell";
import { Panel } from "../components/Panel";
import { ScheduleLine } from "../components/ScheduleLine";
import { REQUEST_POLL_MS, REQUEST_STATUS } from "../constants";
import { UPDATE_APP, UpdateFeature } from "../features";
import { useLoadError } from "../hooks/useLoadError";
import { createRequest, getSchedule, listRequests } from "../services/updateService";
import type { PatternRequestItem, ScheduleStatus } from "../types/deploy";
import { isCliRequest, requesterLabel } from "../utils/cause";
import { errorMessage } from "../utils/error";
import { runsLabel } from "../utils/runs";
import { fullTime, stepTime } from "../utils/time";

/** 위 요청 카드(64 + 테두리) · 카드 사이 · 표 카드 테두리 · 표 머리 · 쪽 넘김 · 머리 띠 · 바닥글 · 본문 여백 */
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + 66 + 16 + LAYOUT.TABLE_BLOCK_BORDER_Y + TABLE_THEAD_H + LAYOUT.PAGINATION_H;

const BUILD_GUIDE: GuideConfig = {
  id: "update/pattern-build",
  steps: [
    { target: "build-request", title: "빌드 · 배포 요청", body: "정기 배포를 기다리지 않고 그날 패턴을 내보낼 때 누릅니다. ptnbuild 빌드 · QC 를 통과하면 postmark 가 바로 배포하고, 하나가 끝날 때까지 새 요청은 받지 않습니다." },
    { target: "build-table", title: "요청 목록", body: "웹 요청과 156 서버에서 명령줄로 돌린 빌드(흐린 '서버 수동 빌드')가 같이 남습니다. 단계마다 시각과 나간 회차, 실패하면 사유가 보입니다. 진행 중이면 15초마다 새로 읽습니다." },
  ],
};

/** 패턴 빌드 — 패턴 수동 빌드 · 배포 요청과 그 진행. (예전에는 배포 현황 오른쪽 칸) */
export function PatternBuildPage() {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const { can } = useFeatures(UPDATE_APP);
  const pageSize = useFixedPageSize({ overhead: OVERHEAD, rowHeight: TABLE_ROW_H });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [schedule, setSchedule] = useState<ScheduleStatus | null>(null);
  const [scheduleKey, setScheduleKey] = useState(0);
  const { error: loadError, track } = useLoadError();

  useEffect(() => {
    getSchedule()
      .then(setSchedule)
      .catch(() => setSchedule(null));
  }, [scheduleKey]);

  const fetcher = useCallback(
    async (cursor: string | undefined, snap: number | undefined, size: number) => {
      const page = await track(listRequests(cursor, snap, size));
      setActiveId(page.active_id);
      return page;
    },
    [track],
  );
  const nav = usePagedNav<PatternRequestItem>({ fetcher, size: pageSize });

  // 진행 중인 요청 번호만 다시 읽는다 — 보고 있는 목록 페이지는 그대로 둔다
  const refreshActive = useCallback(
    () =>
      listRequests(undefined, undefined, 1)
        .then((p) => setActiveId(p.active_id))
        .catch(() => {}),
    [],
  );

  // 진행 중인 요청이 있는 동안만 15초마다 다시 읽는다.
  // 1페이지(최근 요청)를 보고 있으면 목록째(기존 행 유지 — nav.refresh), 다른 페이지면 진행 번호만.
  const pageRef = useRef(nav.page);
  pageRef.current = nav.page;
  useEffect(() => {
    if (activeId === null) return;
    const t = window.setInterval(() => {
      if (pageRef.current === 1) {
        void nav.refresh();
        setScheduleKey((k) => k + 1);
      } else void refreshActive();
    }, REQUEST_POLL_MS);
    return () => window.clearInterval(t);
  }, [activeId, refreshActive, nav.refresh]);

  const muted = { color: c.textMuted };
  const columns: TableColumn<PatternRequestItem>[] = [
    { key: "id", label: "#", width: "56px", muted: true },
    {
      key: "requested_by",
      label: "요청자",
      width: "150px",
      render: (r) =>
        isCliRequest(r.requested_by) ? (
          <span title="156 에서 ptnbuild build 명령으로 돌린 빌드 — 웹 요청 아님" style={muted}>
            {requesterLabel(r.requested_by)}
          </span>
        ) : (
          requesterLabel(r.requested_by)
        ),
    },
    { key: "status", label: "상태", width: "110px", render: (r) => <StatusBadge meta={REQUEST_STATUS[r.status]} /> },
    { key: "created_at", label: "요청", width: "150px", muted: true, render: (r) => fullTime(r.created_at) },
    { key: "build_at", label: "빌드 시작", width: "100px", muted: true, render: (r) => stepTime(r.build_at, r.created_at) },
    { key: "ready_at", label: "배포 대기", width: "100px", muted: true, render: (r) => stepTime(r.ready_at, r.created_at) },
    { key: "deploy_at", label: "배포 시작", width: "100px", muted: true, render: (r) => stepTime(r.deploy_at, r.created_at) },
    { key: "done_at", label: "끝", width: "100px", muted: true, render: (r) => stepTime(r.done_at, r.created_at) },
    {
      key: "runs",
      label: "회차",
      width: "150px",
      render: (r) => {
        const v = runsLabel(r.runs);
        return v ? (
          <span title={r.runs ?? undefined} style={{ fontFamily: "monospace" }}>
            {v}
          </span>
        ) : (
          <span style={muted}>-</span>
        );
      },
    },
    {
      key: "message",
      label: "사유",
      render: (r) =>
        r.status === 6 && r.message ? (
          <span title={r.message} style={{ color: c.danger }}>
            {r.message}
          </span>
        ) : (
          <span style={muted}>-</span>
        ),
    },
  ];

  return (
    <PageShell
      title="패턴 빌드"
      description="패턴을 지금 빌드해 배포하도록 요청하고 진행을 봅니다. 웹 요청과 156 서버에서 명령줄로 돌린 빌드가 같은 목록에 남습니다."
      guide={BUILD_GUIDE}
    >
      <Panel label="빌드 · 배포 요청">
        <div style={{ minHeight: "64px", display: "flex", alignItems: "center", gap: "16px", padding: "10px 16px", flexWrap: "wrap" }}>
          <ScheduleLine schedule={schedule} />
          <span aria-hidden style={{ width: "1px", height: "28px", background: c.border }} />
          <span style={{ flex: 1, minWidth: "280px", fontSize: theme.fontSize.sm, color: c.textSecondary, lineHeight: 1.6 }}>
            정기 배포를 기다리지 않고 그날 패턴을 내보낼 때 요청합니다. 빌드 · QC 를 통과하면 postmark 가 바로 배포합니다.
            <br />
            <span style={muted}>전량 예외 청크(EMPTY_CHUNK_FAIL)는 웹에서 넘기지 않습니다 — 156 에서 ptnbuild build --force.</span>
          </span>
          {can(UpdateFeature.PATTERN_REQUEST) && (
            <Button data-guide="build-request" type="button" onClick={() => setConfirmOpen(true)} disabled={activeId !== null}>
              빌드 · 배포 요청
            </Button>
          )}
        </div>
        {activeId !== null && (
          <div
            role="status"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "9px 16px",
              background: c.primarySoft,
              color: c.primarySoftText,
              borderTop: `1px solid ${c.primarySoftBorder}`,
              fontSize: theme.fontSize.sm,
            }}
          >
            요청 #{activeId} 진행 중 — 끝날 때까지 새 요청을 받지 않습니다. 15초마다 새로 읽습니다.
          </div>
        )}
      </Panel>
      <PagedTable
        guide="build-table"
        nav={nav}
        columns={columns}
        rowKey={(r) => r.id}
        empty="빌드 · 배포 요청이 없습니다."
        emptyHint="정기 배포만 돌았습니다. 그날 바로 낼 패턴이 있으면 위 단추로 요청하세요."
        error={loadError}
        onRetry={() => void nav.refresh()}
      />
      <ConfirmModal
        isOpen={confirmOpen}
        title="패턴 빌드 · 배포 요청"
        confirmLabel="요청"
        busyLabel="요청하는 중…"
        formatError={errorMessage}
        onClose={() => setConfirmOpen(false)}
        onConfirm={async () => {
          try {
            await createRequest();
          } catch (e) {
            // 그 사이 다른 사람이 요청했으면(409) 진행 중 번호를 다시 읽어 버튼을 막는다
            void refreshActive();
            throw e;
          }
          nav.reset(); // 새 요청이 1페이지 맨 위에 오도록 첫 페이지로
          setScheduleKey((k) => k + 1);
        }}
      >
        지금 패턴을 빌드하고 QC 를 통과하면 바로 배포합니다. 하나가 끝날 때까지 새 요청은 받지 않습니다.
      </ConfirmModal>
    </PageShell>
  );
}
