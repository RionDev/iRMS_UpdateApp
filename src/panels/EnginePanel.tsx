import { TABLE_ROW_H, TABLE_THEAD_H, type TableColumn } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { ErrorBanner } from "@common/components/ErrorBanner";
import { PagedTable } from "@common/components/PagedTable";
import { SearchSelect } from "@common/components/SearchSelect";
import { Chip, StatusBadge } from "@common/components/StatusBadge";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useThemeStore } from "@common/stores/themeStore";
import { useCallback, useEffect, useState } from "react";
import { FilterBar, Panel, PanelHead } from "../components/Panel";
import { FIRST_LABEL, FIRST_TITLE, SIGNAL_STATUS } from "../constants";
import { useLoadError } from "../hooks/useLoadError";
import { listCurrent, listPipelines, listSignals } from "../services/updateService";
import type { CurrentItem, PipelineList, SignalFilters, SignalItem } from "../types/deploy";
import { pipelineMeta, pipelineTitle } from "../utils/pipeline";
import { shortTime } from "../utils/time";

/** 지금 배포된 엔진 카드 한 줄 높이 · 칸 수 — 표 쪽 줄 수 계산에 쓴다(엔진 14개 = 7줄로 어림) */
const CELL_H = 34;
const CURRENT_ROWS = 7;
/** 엔진 카드(머리 44 + 7줄 + 테두리) · 카드 사이 · 표 카드 테두리 · 거르기 줄 · 표 머리 · 쪽 넘김 · 머리 띠 · 바닥글 · 본문 여백 */
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + (44 + CELL_H * CURRENT_ROWS + 2) + 16 +
  LAYOUT.TABLE_BLOCK_BORDER_Y + LAYOUT.SEARCHBAR_H + TABLE_THEAD_H + LAYOUT.PAGINATION_H;

/** 엔진마다 지금 배포된 태그 — 2열 표 모양. FIRST 는 회색 꼬리표, 최근 시그널이 DONE 이 아니면 그 상태, master 파이프라인이 실패면 빨간 배지 + 버전 */
function CurrentCard({ items, pipes, error, onRetry }: { items: CurrentItem[]; pipes: PipelineList | null; error: boolean; onRetry: () => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const byId = new Map((pipes?.items ?? []).map((p) => [p.project_id, p]));
  const off = items.filter((i) => !i.enabled).length;
  return (
    <Panel label="지금 배포된 엔진" guide="update-engine">
      <PanelHead
        title="지금 배포된 엔진"
        note="GitLab 릴리스 → autoflow 시그널 → postmark 배포"
        right={
          <span style={{ color: c.textMuted }} title={pipes && !pipes.available ? `master 파이프라인을 못 읽음 — ${pipes.reason}` : undefined}>
            {items.length}개 · 꺼짐 {off}
            {pipes && !pipes.available && " · 파이프라인 못 읽음"}
          </span>
        }
      />
      {error ? (
        <ErrorBanner onRetry={onRetry}>엔진별 현재 태그를 불러오지 못했습니다.</ErrorBanner>
      ) : (
        <div aria-label="엔진별 현재 배포 태그" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
          {items.map((i, n) => {
            const p = byId.get(i.project_id);
            return (
              <div
                key={i.project_id}
                title={i.current_done_at ? `배포 완료 ${i.current_done_at}` : "아직 배포된 태그 없음"}
                style={{
                  height: `${CELL_H}px`,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "0 14px",
                  borderBottom: `1px solid ${c.borderSubtle}`,
                  borderRight: n % 2 === 0 ? `1px solid ${c.borderSubtle}` : undefined,
                  fontSize: theme.fontSize.base,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  opacity: i.enabled ? 1 : 0.5,
                }}
              >
                <b style={{ fontWeight: 600, minWidth: "64px", color: c.text }}>{i.project_name}</b>
                <span style={{ fontFamily: "monospace", color: c.textSecondary }}>{i.current_tag ?? "-"}</span>
                {i.current_is_first && <Chip title={FIRST_TITLE}>{FIRST_LABEL}</Chip>}
                {i.latest_status !== null && i.latest_status !== 3 && (
                  <StatusBadge meta={SIGNAL_STATUS[i.latest_status]} title={`가장 최근 시그널 ${i.latest_tag}`} />
                )}
                {p?.error && <StatusBadge tone="muted" title={p.error}>조회 실패</StatusBadge>}
                {p?.pipeline && p.pipeline.status !== "success" && (
                  <>
                    <StatusBadge meta={pipelineMeta(p.pipeline.status)} title={pipelineTitle(p.pipeline)} />
                    {p.pipeline.status === "failed" && p.pipeline.version && (
                      <span style={{ fontFamily: "monospace", fontSize: theme.fontSize.sm, color: c.danger }} title={pipelineTitle(p.pipeline)}>
                        {p.pipeline.version}
                      </span>
                    )}
                  </>
                )}
                {!i.enabled && <span style={{ fontSize: theme.fontSize.sm, color: c.textMuted }}>꺼짐</span>}
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

/** 배포 현황 왼쪽 — 엔진: 지금 배포된 태그 + 배포 시그널 표. */
export function EnginePanel() {
  const pageSize = useFixedPageSize({ overhead: OVERHEAD, rowHeight: TABLE_ROW_H });
  const [current, setCurrent] = useState<CurrentItem[]>([]);
  const [currentError, setCurrentError] = useState(false);
  const [pipes, setPipes] = useState<PipelineList | null>(null);
  const [filters, setFilters] = useState<SignalFilters>({});
  const filterKey = JSON.stringify(filters);
  const { error: loadError, track } = useLoadError();

  const loadCurrent = useCallback(() => {
    listCurrent()
      .then((p) => {
        setCurrent(p.items);
        setCurrentError(false);
      })
      .catch(() => setCurrentError(true));
    listPipelines()
      .then(setPipes)
      .catch(() => setPipes(null));
  }, []);
  useEffect(loadCurrent, [loadCurrent]);

  const fetcher = useCallback(
    (cursor: string | undefined, snap: number | undefined, size: number) => track(listSignals(filters, cursor, snap, size)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey],
  );
  const nav = usePagedNav<SignalItem>({ fetcher, size: pageSize, deps: [filterKey] });

  // 새로고침: 위 카드 · 지금 쪽을 다시 읽되 쪽을 처음으로 돌리지 않는다(깜빡임 없이)
  const refreshAll = () => {
    loadCurrent();
    void nav.refresh();
  };

  const columns: TableColumn<SignalItem>[] = [
    { key: "project_name", label: "엔진", width: "92px", render: (s) => <span style={s.is_first ? { opacity: 0.6 } : undefined}>{s.project_name}</span> },
    { key: "tag", label: "태그", width: "84px", render: (s) => <span style={{ fontFamily: "monospace", opacity: s.is_first ? 0.6 : 1 }}>{s.tag}</span> },
    {
      key: "status",
      label: "상태",
      render: (s) =>
        s.is_first ? (
          <Chip title={FIRST_TITLE}>{FIRST_LABEL}</Chip>
        ) : (
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
            <StatusBadge meta={SIGNAL_STATUS[s.status]} />
            {s.status === 4 && s.message && <FailText text={s.message} />}
          </span>
        ),
    },
    { key: "created_at", label: "생성", width: "104px", muted: true, render: (s) => shortTime(s.created_at) },
    { key: "done_at", label: "완료", width: "104px", muted: true, render: (s) => shortTime(s.done_at) },
  ];

  const set = (k: keyof SignalFilters) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    const v = e.target.value;
    setFilters({ ...filters, [k]: v === "" ? undefined : k === "status" ? Number(v) : v });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px", minWidth: 0, minHeight: 0 }}>
      <CurrentCard items={current} pipes={pipes} error={currentError} onRetry={loadCurrent} />
      <PagedTable
        guide="update-signals"
        dense
        nav={nav}
        columns={columns}
        rowKey={(s) => s.id}
        empty="시그널이 없습니다."
        emptyHint={filterKey !== "{}" ? "거르기를 '전체'로 돌려 보세요." : undefined}
        error={loadError}
        onRetry={() => void nav.refresh()}
        toolbar={
          <FilterBar
            right={
              <Button type="button" variant="ghost" size="sm" onClick={refreshAll}>
                새로고침
              </Button>
            }
          >
            <SearchSelect aria-label="엔진" value={filters.project_name ?? ""} onChange={set("project_name")} style={{ width: "130px" }}>
              <option value="">엔진: 전체</option>
              {current.map((c) => (
                <option key={c.project_id} value={c.project_name}>
                  {c.project_name}
                </option>
              ))}
            </SearchSelect>
            <SearchSelect aria-label="상태" value={filters.status ?? ""} onChange={set("status")} style={{ width: "120px" }}>
              <option value="">상태: 전체</option>
              {[1, 2, 3, 4].map((s) => (
                <option key={s} value={s}>
                  {SIGNAL_STATUS[s].label}
                </option>
              ))}
            </SearchSelect>
            <SearchSelect aria-label="구분" value={filters.kind ?? ""} onChange={set("kind")} style={{ width: "120px" }}>
              <option value="">구분: 전체</option>
              <option value="signal">시그널</option>
              <option value="first">FIRST</option>
            </SearchSelect>
          </FilterBar>
        }
      />
    </div>
  );
}

function FailText({ text }: { text: string }) {
  const { theme } = useThemeStore();
  return (
    <span title={text} style={{ color: theme.colors.danger, fontSize: theme.fontSize.sm, overflow: "hidden", textOverflow: "ellipsis" }}>
      {text}
    </span>
  );
}
