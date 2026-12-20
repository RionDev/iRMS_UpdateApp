import type { GuideConfig } from "@common/components/GuideTour";
import { TABLE_ROW_H, TABLE_THEAD_H, type TableColumn } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { Chips } from "@common/components/Chips";
import { Drawer } from "@common/components/Drawer";
import { Icon } from "@common/components/Icon";
import { PagedTable } from "@common/components/PagedTable";
import { SearchInput } from "@common/components/SearchInput";
import { Chip, StatusBadge } from "@common/components/StatusBadge";
import { LAYOUT, useFixedPageSize } from "@common/hooks/useFixedPageSize";
import { usePagedNav } from "@common/hooks/usePagedNav";
import { useThemeStore } from "@common/stores/themeStore";
import { useCallback, useEffect, useState } from "react";
import { FilterBar } from "../components/Panel";
import { PageShell } from "../components/PageShell";
import { LOG_RESULT, LOG_TRIGGER } from "../constants";
import { useLoadError } from "../hooks/useLoadError";
import { listLogs } from "../services/updateService";
import type { LogFilters, LogItem } from "../types/deploy";
import { logCause } from "../utils/cause";
import { parseInputs } from "../utils/inputs";
import { changedKeys, diffInputs, type InputChange } from "../utils/inputsDiff";
import { fullTime } from "../utils/time";

type Kind = "pattern" | "engine";

/** 거르기 줄 · 탭 줄 · 표 머리 · 쪽 넘김 · 표 카드 테두리 · 머리 띠 · 바닥글 · 본문 여백 */
const OVERHEAD =
  LAYOUT.HEADER_H + LAYOUT.FOOTER_H + LAYOUT.MAIN_PAD_Y + LAYOUT.TABLE_BLOCK_BORDER_Y + LAYOUT.SEARCHBAR_H + LAYOUT.FILTER_ROW_H + TABLE_THEAD_H + LAYOUT.PAGINATION_H;

const RESULT_OPTIONS = [
  { value: undefined, label: "전체" },
  ...[1, 2].map((r) => ({ value: r as number | undefined, label: LOG_RESULT[r].label })),
];

const KIND_NOTE: Record<Kind, string> = {
  pattern: "정기 · 수동 배포 — archive 최신 회차(photon · BD · BFExcept)와 엔진 현재 태그",
  engine: "시그널 배포 — 그 엔진 태그만 바뀌고 패턴은 앞 배포 그대로",
};

/** 패턴 배포의 바뀐 것 — 새 회차만 한 줄로(앞 값은 마우스를 올리거나 줄을 눌러 본다) */
function NewValues({ items, emptyText }: { items: InputChange[]; emptyText: string }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  if (items.length === 0) return <span style={{ color: c.textMuted }}>{emptyText}</span>;
  return (
    <span style={{ fontFamily: "monospace", fontSize: theme.fontSize.sm, color: c.textSecondary, overflow: "hidden", textOverflow: "ellipsis" }}>
      {items.map((x, i) => (
        <span key={x.label} title={x.from ? `앞 ${x.from}` : "새로 들어옴"}>
          {i > 0 && <span style={{ color: c.textMuted, margin: "0 8px" }}>·</span>}
          <b style={{ fontFamily: theme.fontFamily, fontWeight: 600, color: c.text }}>{x.label}</b>{" "}
          <span style={{ color: c.primarySoftText, fontWeight: 600 }}>{x.to}</span>
        </span>
      ))}
    </span>
  );
}

/** 엔진 배포의 바뀐 것 — 앞 → 이번 */
function FromTo({ items, emptyText }: { items: InputChange[]; emptyText: string }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  if (items.length === 0) return <span style={{ color: c.textMuted }}>{emptyText}</span>;
  return (
    <span style={{ fontFamily: "monospace", fontSize: theme.fontSize.sm, color: c.textSecondary, overflow: "hidden", textOverflow: "ellipsis" }}>
      {items.map((x, i) => (
        <span key={x.label}>
          {i > 0 && <span style={{ color: c.textMuted, margin: "0 8px" }}>·</span>}
          <b style={{ fontFamily: theme.fontFamily, fontWeight: 600, color: c.text }}>{x.label}</b> {x.from ?? "새로"} →{" "}
          <span style={{ color: c.primarySoftText, fontWeight: 600 }}>{x.to}</span>
        </span>
      ))}
    </span>
  );
}

function Result({ l }: { l: LogItem }) {
  const { theme } = useThemeStore();
  return (
    <span title={l.reason ?? undefined} style={{ display: "inline-flex", gap: "8px", alignItems: "center", minWidth: 0 }}>
      <StatusBadge meta={LOG_RESULT[l.result]} />
      {l.reason && <span style={{ color: theme.colors.danger, fontSize: theme.fontSize.sm, overflow: "hidden", textOverflow: "ellipsis" }}>{l.reason.split(" ")[0]}</span>}
    </span>
  );
}

/** 줄을 누르면 여는 서랍 — 시각 · 계기 · 결과, 이번에 바뀐 것(앞 → 이번), 들어간 전체(바뀐 키는 파랗게) */
function LogDetail({ log, onClose }: { log: LogItem; onClose: () => void }) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const parsed = parseInputs(log.inputs);
  const d = diffInputs(log.inputs, log.prev_inputs, log.logged_at);
  const changed = changedKeys(log.inputs, log.prev_inputs);
  const rows = [...d.patterns, ...d.engines];
  const sub = { fontSize: theme.fontSize.sm, color: c.textMuted, fontWeight: 400, marginLeft: "6px" };
  const h3 = { margin: "0 0 8px", fontSize: theme.fontSize.base, fontWeight: 600, color: c.text };
  const cell = { padding: "7px 12px", borderBottom: `1px solid ${c.borderSubtle}`, textAlign: "left" as const };
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", color: c.text, fontSize: theme.fontSize.base }}>
      <div style={{ flex: "0 0 64px", display: "flex", alignItems: "center", gap: "10px", padding: "0 24px", borderBottom: `1px solid ${c.border}` }}>
        <h2 style={{ margin: 0, fontSize: theme.fontSize.lg, fontWeight: 600 }}>배포 기록 #{log.id}</h2>
        <StatusBadge meta={LOG_RESULT[log.result]} />
        <Button type="button" variant="ghost" size="sm" aria-label="닫기" onClick={onClose} style={{ marginLeft: "auto" }}>
          <Icon name="x" size={16} />
        </Button>
      </div>
      <div style={{ flex: 1, overflow: "auto", padding: "16px 24px 24px" }}>
        <dl style={{ margin: "0 0 20px", display: "grid", gridTemplateColumns: "72px minmax(0, 1fr)", gap: "10px 12px" }}>
          <dt style={{ color: c.textMuted, fontSize: theme.fontSize.sm }}>시각</dt>
          <dd style={{ margin: 0 }}>{log.logged_at}</dd>
          <dt style={{ color: c.textMuted, fontSize: theme.fontSize.sm }}>계기</dt>
          <dd style={{ margin: 0, display: "flex", gap: "8px", alignItems: "center" }}>
            <Chip>{LOG_TRIGGER[log.trigger]}</Chip>
            {logCause(log)}
          </dd>
          {log.reason && (
            <>
              <dt style={{ color: c.textMuted, fontSize: theme.fontSize.sm }}>사유</dt>
              <dd style={{ margin: 0, color: c.danger, wordBreak: "break-all" }}>{log.reason}</dd>
            </>
          )}
        </dl>

        <h3 style={h3}>
          이번에 바뀐 것<span style={sub}>{d.compared ? "바로 앞 성공 배포와 비교" : "앞 성공 배포가 없어 비교하지 않습니다"}</span>
        </h3>
        {d.compared &&
          (rows.length === 0 ? (
            <p style={{ margin: "0 0 20px", color: c.textMuted }}>바뀐 것 없음</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", margin: "0 0 20px", border: `1px solid ${c.border}`, fontSize: theme.fontSize.sm }}>
              <thead>
                <tr style={{ background: c.tableHead, color: c.textSecondary }}>
                  <th style={cell}>항목</th>
                  <th style={cell}>앞</th>
                  <th style={cell}>이번</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.label}>
                    <td style={{ ...cell, fontWeight: 600 }}>{x.label}</td>
                    <td style={{ ...cell, fontFamily: "monospace" }}>{x.from ?? "새로"}</td>
                    <td style={{ ...cell, fontFamily: "monospace", color: c.primarySoftText, fontWeight: 600 }}>{x.to}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        {d.stale.length > 0 && log.trigger !== 2 && (
          <p style={{ margin: "-8px 0 20px", color: c.warningSoftText, fontSize: theme.fontSize.sm }}>
            ⚠ 배포한 날의 회차가 아닙니다: {d.stale.map((s) => `${s.label} ${s.value}`).join(" · ")} — 그날 빌드가 실패해 이전 회차가 나갔습니다.
          </p>
        )}

        <h3 style={h3}>
          들어간 전체
          <span style={sub}>{parsed.ok ? `${parsed.pairs.length}개${changed.size ? " · 바뀐 것은 파랗게" : ""}` : "형식을 풀지 못해 원문 그대로"}</span>
        </h3>
        {parsed.ok && parsed.pairs.length > 0 ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", columnGap: "16px", fontFamily: "monospace", fontSize: theme.fontSize.sm }}>
            {parsed.pairs.map(([key, value], i) => {
              const on = changed.has(key);
              return (
                <div
                  key={`${key}-${i}`}
                  style={{ display: "flex", justifyContent: "space-between", gap: "8px", padding: "5px 0", borderBottom: `1px solid ${c.borderSubtle}`, color: on ? c.primarySoftText : c.text, fontWeight: on ? 600 : 400 }}
                >
                  <span style={{ color: on ? undefined : c.textMuted }}>{key}</span>
                  <span style={{ wordBreak: "break-all", textAlign: "right" }}>{value}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <pre style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-all", fontSize: theme.fontSize.sm }}>{log.inputs}</pre>
        )}
      </div>
    </div>
  );
}

const LOGS_GUIDE: GuideConfig = {
  id: "update/logs@2",
  steps: [
    { target: "logs-filter", title: "거르기", body: "결과(DONE · FAILED)와 기간으로 거릅니다. 두 탭에 같이 걸립니다." },
    { target: "logs-tabs", title: "패턴 · 엔진", body: "패턴은 정기 · 수동 배포, 엔진은 시그널로 엔진 하나만 바뀐 배포입니다. 한 줄이 TES6.0 · TLX6.0 트리 전체를 한 번 내보낸 것이고, 바로 앞 성공 배포와 달라진 것만 보여 줍니다." },
    { target: "logs-table", title: "자세히", body: "줄을 누르면 오른쪽 서랍에 앞 → 이번 값과 그 배포에 들어간 전체가 열립니다." },
  ],
};

/** 배포 기록 — 패턴 | 엔진 탭. 표가 본문 폭 전체라 바뀐 것이 한 줄에 들어간다. */
export function LogsPage() {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const pageSize = useFixedPageSize({ overhead: OVERHEAD, rowHeight: TABLE_ROW_H });
  const [kind, setKind] = useState<Kind>("pattern");
  const [filters, setFilters] = useState<LogFilters>({});
  const [selected, setSelected] = useState<LogItem | null>(null);
  const [otherTotal, setOtherTotal] = useState<number | null>(null);
  const key = JSON.stringify(filters);
  const { error, track } = useLoadError();

  const fetcher = useCallback(
    (cursor: string | undefined, snap: number | undefined, size: number) => track(listLogs({ ...filters, kind }, cursor, snap, size)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, kind],
  );
  const nav = usePagedNav<LogItem>({ fetcher, size: pageSize, deps: [key, kind] });

  // 보고 있지 않은 탭의 건수 — 탭에 숫자로
  const other: Kind = kind === "pattern" ? "engine" : "pattern";
  useEffect(() => {
    let stale = false;
    listLogs({ ...filters, kind: other }, undefined, undefined, 1)
      .then((p) => !stale && setOtherTotal(p.total ?? null))
      .catch(() => !stale && setOtherTotal(null));
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, other]);

  const counts: Record<Kind, number | null> = { [kind]: nav.loading && nav.items.length === 0 ? null : nav.total ?? null, [other]: otherTotal } as Record<Kind, number | null>;

  const time: TableColumn<LogItem> = { key: "logged_at", label: "시각", width: "150px", muted: true, render: (l) => fullTime(l.logged_at) };
  const result: TableColumn<LogItem> = { key: "result", label: "결과", width: "150px", render: (l) => <Result l={l} /> };
  const columns: TableColumn<LogItem>[] =
    kind === "pattern"
      ? [
          time,
          {
            key: "cause",
            label: "계기",
            width: "260px",
            render: (l) => (
              <span style={{ display: "inline-flex", gap: "6px", alignItems: "center", minWidth: 0 }}>
                <Chip>{LOG_TRIGGER[l.trigger]}</Chip>
                {l.trigger === 3 && <span style={{ fontSize: theme.fontSize.sm, color: c.textSecondary, overflow: "hidden", textOverflow: "ellipsis" }}>{logCause(l)}</span>}
              </span>
            ),
          },
          {
            key: "changed",
            label: "바뀐 것",
            render: (l) => {
              const d = diffInputs(l.inputs, l.prev_inputs, l.logged_at);
              return (
                <span style={{ display: "inline-flex", alignItems: "center", gap: "10px", minWidth: 0, maxWidth: "100%" }}>
                  <NewValues items={[...d.patterns, ...d.engines]} emptyText={l.result === 1 ? "바뀐 것 없음" : "-"} />
                  {l.result === 1 && d.stale.length > 0 && (
                    <span
                      title={`배포한 날의 회차가 아닙니다: ${d.stale.map((s) => `${s.label} ${s.value}`).join(" · ")}`}
                      style={{ flexShrink: 0, color: c.warningSoftText, fontSize: theme.fontSize.sm }}
                    >
                      ⚠ 이전 회차
                    </span>
                  )}
                </span>
              );
            },
          },
          result,
        ]
      : [
          time,
          { key: "signal", label: "시그널", width: "260px", render: (l) => (l.signal_project_name ? `${l.signal_project_name} ${l.signal_tag}` : "-") },
          {
            key: "changed",
            label: "바뀐 엔진",
            render: (l) => {
              const d = diffInputs(l.inputs, l.prev_inputs, l.logged_at);
              return <FromTo items={[...d.engines, ...d.patterns]} emptyText={l.result === 1 ? "바뀐 것 없음" : "-"} />;
            },
          },
          result,
        ];

  const tab = (k: Kind, label: string) => {
    const on = k === kind;
    return (
      <button
        key={k}
        type="button"
        role="tab"
        aria-selected={on}
        onClick={() => setKind(k)}
        style={{
          height: "40px",
          padding: "0 14px",
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          border: 0,
          borderBottom: `2px solid ${on ? c.primary : "transparent"}`,
          marginBottom: "-1px",
          background: "none",
          color: on ? c.primarySoftText : c.textSecondary,
          fontWeight: on ? 600 : 400,
          fontSize: theme.fontSize.base,
          fontFamily: theme.fontFamily,
          cursor: "pointer",
        }}
      >
        {label}
        {counts[k] !== null && <span style={{ fontSize: theme.fontSize.sm, color: c.textMuted, fontWeight: 400 }}>{counts[k]}</span>}
      </button>
    );
  };

  const narrowed = key !== "{}";
  return (
    <PageShell
      title="배포 기록"
      description="TES6.0 · TLX6.0 트리를 한 번 내보낸 것이 한 줄입니다. 바로 앞 성공 배포와 비교해 바뀐 것만 보여 주고, 줄을 누르면 들어간 전체를 봅니다."
      guide={LOGS_GUIDE}
    >
      <PagedTable
        guide="logs-table"
        nav={nav}
        columns={columns}
        rowKey={(l) => l.id}
        onRowClick={setSelected}
        isSelected={(l) => l.id === selected?.id}
        empty={kind === "pattern" ? "조건에 맞는 패턴 배포 기록이 없습니다." : "조건에 맞는 시그널 배포 기록이 없습니다."}
        emptyHint={narrowed ? "기간을 넓히거나 결과를 '전체'로 두세요." : undefined}
        error={error}
        onRetry={() => void nav.refresh()}
        toolbar={
          <>
            <FilterBar
              guide="logs-filter"
              right={
                <Button type="button" variant="ghost" size="sm" onClick={() => void nav.refresh()}>
                  새로고침
                </Button>
              }
            >
              <Chips ariaLabel="결과" size="sm" options={RESULT_OPTIONS} value={filters.result} onChange={(v) => setFilters({ ...filters, result: v })} />
              <span aria-hidden style={{ width: "1px", height: "20px", background: c.border, margin: "0 4px" }} />
              <span style={{ fontSize: theme.fontSize.sm, color: c.textMuted }}>기간</span>
              <SearchInput
                id="logs-from"
                type="date"
                aria-label="시작일"
                value={filters.date_from ?? ""}
                onChange={(e) => setFilters({ ...filters, date_from: e.target.value || undefined })}
                style={{ width: "150px" }}
              />
              <span style={{ color: c.textMuted }}>~</span>
              <SearchInput
                id="logs-to"
                type="date"
                aria-label="종료일"
                value={filters.date_to ?? ""}
                onChange={(e) => setFilters({ ...filters, date_to: e.target.value || undefined })}
                style={{ width: "150px" }}
              />
            </FilterBar>
            <div
              role="tablist"
              aria-label="기록 종류"
              data-guide="logs-tabs"
              style={{ flex: `0 0 ${LAYOUT.FILTER_ROW_H}px`, display: "flex", alignItems: "center", padding: "0 8px", borderBottom: `1px solid ${c.border}`, minWidth: 0 }}
            >
              {tab("pattern", "패턴")}
              {tab("engine", "엔진")}
              <span style={{ marginLeft: "auto", paddingRight: "8px", fontSize: theme.fontSize.sm, color: c.textMuted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {KIND_NOTE[kind]}
              </span>
            </div>
          </>
        }
      />
      <Drawer isOpen={selected !== null} onClose={() => setSelected(null)} width="560px">
        {selected && <LogDetail log={selected} onClose={() => setSelected(null)} />}
      </Drawer>
    </PageShell>
  );
}

