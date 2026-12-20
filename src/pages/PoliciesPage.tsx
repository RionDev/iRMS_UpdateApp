import type { GuideConfig } from "@common/components/GuideTour";
import { Button } from "@common/components/Button";
import { ErrorBanner } from "@common/components/ErrorBanner";
import { useFeatures } from "@common/hooks/useFeatures";
import { useThemeStore } from "@common/stores/themeStore";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FormModal } from "../components/FormModal";
import { LockMark } from "../components/LockMark";
import { NoteBox } from "../components/NoteBox";
import { PageShell } from "../components/PageShell";
import { Panel, PanelHead } from "../components/Panel";
import { UPDATE_APP, UpdateFeature } from "../features";
import { useLoadError } from "../hooks/useLoadError";
import { getSchedule, listDaemonPolicies, updateDaemonPolicies } from "../services/updateService";
import type { DaemonPolicies, DaemonPolicy, PolicyEdits, PolicyKey } from "../types/deploy";
import { deployTimeWarnings } from "../utils/deployTime";
import { InputError } from "../utils/error";
import { changedOnly, editErrors, editList } from "../utils/policy";

function rangeText(k: PolicyKey) {
  return k.kind === "uint" && k.min !== null ? `${k.min}~${k.max}` : null;
}

function DaemonCard({
  d,
  edits,
  errors,
  warnings,
  canEdit,
  onEdit,
}: {
  d: DaemonPolicy;
  edits: PolicyEdits;
  errors: Record<string, string>;
  /** 막지는 않는 경고 (서비스.키 → 문구들) */
  warnings: Record<string, string[]>;
  canEdit: boolean;
  onEdit: (service: string, key: string, value: string) => void;
}) {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const cellStyle = { padding: "10px 16px", borderBottom: `1px solid ${c.borderSubtle}` };
  const broken = d.parse_errors.length > 0;
  return (
    <Panel label={d.service} style={{ scrollMarginTop: "8px" }}>
      <div id={`daemon-${d.service}`} />
      <PanelHead
        title={d.service}
        note={d.host}
        right={d.updated_date && <span style={{ color: c.textMuted }}>수정 {d.updated_date.slice(0, 16)}</span>}
      />
      {d.desc && (
        <div style={{ padding: "8px 16px", background: c.tableHead, borderBottom: `1px solid ${c.border}`, fontSize: theme.fontSize.sm, color: c.textSecondary, lineHeight: 1.6 }}>
          주의: {d.desc}
        </div>
      )}
      {broken && (
        <div style={{ padding: "12px 16px 0" }}>
          <NoteBox tone="danger">
            지금 DB 값을 데몬 규칙으로 풀지 못해 웹에서 고칠 수 없습니다.
            {d.parse_errors.map((e) => `\n· ${e}`).join("")}
          </NoteBox>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "240px minmax(200px, 300px) minmax(0, 1fr)" }}>
        {d.keys.map((k) => {
          const id = `${d.service}.${k.name}`;
          const edited = edits[d.service]?.[k.name];
          const value = edited ?? d.values[k.name] ?? "";
          const err = errors[id];
          const changed = edited !== undefined && edited !== d.values[k.name];
          const editable = canEdit && !broken && !k.readonly;
          const range = rangeText(k);
          return (
            <div key={k.name} style={{ display: "contents" }}>
              <label htmlFor={id} style={{ ...cellStyle, fontSize: theme.fontSize.base, lineHeight: 1.4, color: c.text }}>
                {k.label}
                <div style={{ fontFamily: "monospace", fontSize: theme.fontSize.sm, color: c.textMuted }}>{k.name}</div>
              </label>
              <div style={{ ...cellStyle, display: "flex", flexDirection: "column", gap: "4px", minWidth: 0 }}>
                {editable ? (
                  <input
                    id={id}
                    value={value}
                    onChange={(e) => onEdit(d.service, k.name, e.target.value)}
                    aria-invalid={!!err}
                    style={{
                      height: "32px",
                      padding: "0 10px",
                      fontFamily: "monospace",
                      fontSize: theme.fontSize.base,
                      color: c.text,
                      background: err ? c.surface : changed ? c.primarySoft : c.surface,
                      border: `1px solid ${err ? c.danger : changed ? c.primary : c.border}`,
                      borderRadius: theme.radius.sm,
                      minWidth: 0,
                    }}
                  />
                ) : (
                  <span id={id} style={{ fontFamily: "monospace", fontSize: theme.fontSize.base, padding: "6px 0", wordBreak: "break-all", color: k.readonly ? c.textMuted : c.text }}>
                    {value || "-"}
                    {k.readonly && <LockMark reason={k.readonly} />}
                  </span>
                )}
                {err && (
                  <span role="alert" style={{ fontSize: theme.fontSize.sm, color: c.danger }}>
                    {err}
                  </span>
                )}
                {!err &&
                  warnings[id]?.map((w) => (
                    <span key={w} style={{ fontSize: theme.fontSize.sm, color: c.warningSoftText, lineHeight: 1.5 }}>
                      ⚠ {w}
                    </span>
                  ))}
              </div>
              <span style={{ ...cellStyle, fontSize: theme.fontSize.sm, color: c.textMuted, lineHeight: 1.6 }}>
                {range && <b style={{ fontWeight: 600, color: c.textSecondary }}>{range} · </b>}
                {k.readonly ? `읽기 전용 — ${k.readonly}` : k.help}
              </span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

const POLICIES_GUIDE: GuideConfig = {
  id: "update/policies@2",
  steps: [
    { target: "policies-jump", title: "바로 가기", body: "데몬 이름을 누르면 그 카드로 내려갑니다. 위 띠는 내려도 그대로 남습니다." },
    { target: "policies-cards", title: "데몬 정책", body: "배포 데몬 3개의 설정 값입니다. 데몬이 약 1시간마다 다시 읽습니다. 회색 자물쇠는 바꿀 수 없는 값, 고친 칸은 파랗게, 범위를 벗어난 칸은 빨갛게 됩니다. 정기 배포 시각은 NpPostmark 의 DEPLOY_TIME 입니다." },
    { target: "policies-save", title: "되돌리기 · 저장", body: "고친 값은 저장을 눌러야 들어갑니다. 저장 전에 바뀌는 값과 영향을 한 번 더 보여 줍니다. 되돌리기는 저장 전 고친 것을 모두 버립니다." },
  ],
};

export function PoliciesPage() {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const { can } = useFeatures(UPDATE_APP);
  const canEdit = can(UpdateFeature.SETTINGS);
  const [data, setData] = useState<DaemonPolicies | null>(null);
  const [edits, setEdits] = useState<PolicyEdits>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { error: loadError, track } = useLoadError();
  const [todayDeployedAt, setTodayDeployedAt] = useState<string | null>(null);

  const load = useCallback(() => {
    track(listDaemonPolicies())
      .then((d) => {
        setData(d);
        setEdits({});
      })
      .catch(() => {});
  }, [track]);
  useEffect(load, [load]);
  useEffect(() => {
    getSchedule()
      .then((s) => setTodayDeployedAt(s.today_schedule_deployed_at))
      .catch(() => {});
  }, [data]);

  const errors = useMemo(() => (data ? editErrors(data, edits) : {}), [data, edits]);
  const changes = useMemo(() => (data ? editList(data, edits) : []), [data, edits]);
  const hasErrors = Object.keys(errors).length > 0;

  // 정기 배포 시각(NpPostmark.DEPLOY_TIME) 경고 — QA 수집 뒤 · 빌드 시각과 2시간 미만 · 오늘 한 번 더 배포
  const warnings = useMemo((): Record<string, string[]> => {
    if (!data) return {};
    const val = (svc: string, key: string) =>
      edits[svc]?.[key] ?? data.services.find((x) => x.service === svc)?.values[key];
    const time = val("NpPostmark", "DEPLOY_TIME");
    const build = val("NpPtnBuild", "BUILD_HOUR");
    if (time === undefined) return {};
    const list = deployTimeWarnings({
      time,
      buildHour: build !== undefined && /^\+?[0-9]+$/.test(build) ? Number(build) : null,
      todayDeployedAt,
      now: new Date(),
      timeChanged: changes.some((ch) => ch.service === "NpPostmark" && ch.key === "DEPLOY_TIME"),
    });
    return list.length ? { "NpPostmark.DEPLOY_TIME": list } : {};
  }, [data, edits, changes, todayDeployedAt]);

  const onEdit = (service: string, key: string, value: string) =>
    setEdits((e) => ({ ...e, [service]: { ...e[service], [key]: value } }));

  return (
    <PageShell
      title="데몬 정책"
      description="156 서버 배포 데몬 3개의 설정(photon-db policy_daemon)입니다. 데몬이 약 1시간마다 다시 읽고, 데몬을 멈추거나 데이터를 지울 수 있는 값은 저장하지 않습니다."
      guide={POLICIES_GUIDE}
    >
      <Panel label="바로 가기 · 저장">
        <div style={{ height: "56px", display: "flex", alignItems: "center", gap: "8px", padding: "0 16px", whiteSpace: "nowrap" }}>
          <span style={{ fontSize: theme.fontSize.sm, color: c.textMuted, marginRight: "4px" }}>바로 가기</span>
          <span data-guide="policies-jump" style={{ display: "inline-flex", gap: "6px" }}>
            {(data?.services ?? []).map((d) => (
              <button
                key={d.service}
                type="button"
                className="irms-chip"
                onClick={() => document.getElementById(`daemon-${d.service}`)?.parentElement?.scrollIntoView({ behavior: "smooth", block: "start" })}
                style={{
                  height: "28px",
                  padding: "0 12px",
                  borderRadius: "999px",
                  border: `1px solid ${c.border}`,
                  background: c.surface,
                  color: c.textSecondary,
                  fontSize: theme.fontSize.base,
                  fontFamily: theme.fontFamily,
                  cursor: "pointer",
                }}
              >
                {d.service}
              </button>
            ))}
          </span>
          {canEdit && data && (
            <>
              <span style={{ marginLeft: "auto", fontSize: theme.fontSize.sm, color: hasErrors ? c.danger : c.textSecondary }}>
                {hasErrors ? `고칠 칸 ${Object.keys(errors).length}개 · ` : ""}바뀐 값 {changes.length}개
              </span>
              <span data-guide="policies-save" style={{ display: "inline-flex", gap: "8px" }}>
                <Button type="button" variant="secondary" onClick={() => setEdits({})} disabled={changes.length === 0 && !hasErrors}>
                  되돌리기
                </Button>
                <Button type="button" onClick={() => setConfirmOpen(true)} disabled={changes.length === 0 || hasErrors}>
                  저장
                </Button>
              </span>
            </>
          )}
        </div>
      </Panel>
      {loadError && <ErrorBanner inCard={false} onRetry={load}>{loadError}</ErrorBanner>}
      {data && (
        <div data-guide="policies-cards" style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: "16px" }}>
          {data.services.map((d) => (
            <DaemonCard key={d.service} d={d} edits={edits} errors={errors} warnings={warnings} canEdit={canEdit} onEdit={onEdit} />
          ))}
        </div>
      )}

      <FormModal
        isOpen={confirmOpen}
        title="데몬 정책 저장"
        confirmLabel="저장"
        busyLabel="저장하는 중…"
        onClose={() => setConfirmOpen(false)}
        onConfirm={async () => {
          if (!data) return;
          if (hasErrors) throw new InputError("빨간 칸을 먼저 고쳐 주세요");
          const fresh = await updateDaemonPolicies(changedOnly(data, edits));
          setData(fresh);
          setEdits({});
        }}
      >
        <div style={{ border: `1px solid ${c.border}`, borderRadius: theme.radius.md, overflow: "hidden" }}>
          {changes.map((ch, i) => (
            <div
              key={`${ch.service}.${ch.key}`}
              style={{ padding: "7px 12px", borderTop: i ? `1px solid ${c.borderSubtle}` : undefined, fontFamily: "monospace", fontSize: theme.fontSize.sm, wordBreak: "break-all", color: c.text }}
            >
              <span style={{ color: c.textMuted }}>{ch.service}.</span>
              {ch.key}: {ch.from} → <b style={{ color: c.primarySoftText }}>{ch.to}</b>
            </div>
          ))}
        </div>
        {Object.values(warnings).flat().length > 0 && (
          <NoteBox tone="warning">
            {Object.values(warnings)
              .flat()
              .map((w) => `⚠ ${w}`)
              .join("\n")}
          </NoteBox>
        )}
        <span style={{ fontSize: theme.fontSize.sm, color: c.textMuted }}>
          데몬이 약 1시간 안에 다시 읽어 반영합니다. 보관 일수는 날짜가 바뀔 때, 빌드 · 업데이트 시각은 지금 시각과 같으면 바로 돕니다.
        </span>
      </FormModal>
    </PageShell>
  );
}
