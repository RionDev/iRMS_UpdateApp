import type { GuideConfig } from "@common/components/GuideTour";
import type { TableColumn } from "@common/components/BaseTable";
import { Button } from "@common/components/Button";
import { ConfirmModal } from "@common/components/ConfirmModal";
import { Input } from "@common/components/Input";
import { PagedTable, staticNav } from "@common/components/PagedTable";
import { Chip, StatusBadge } from "@common/components/StatusBadge";
import { useFeatures } from "@common/hooks/useFeatures";
import { useThemeStore } from "@common/stores/themeStore";
import { useCallback, useEffect, useState } from "react";
import { FormModal } from "../components/FormModal";
import { LockMark } from "../components/LockMark";
import { NoteBox } from "../components/NoteBox";
import { FilterBar } from "../components/Panel";
import { PageShell } from "../components/PageShell";
import { Switch } from "../components/Switch";
import { useLoadError } from "../hooks/useLoadError";
import { UPDATE_APP, UpdateFeature } from "../features";
import { checkTarget, createTarget, deleteTarget, getGitlabProject, listTargets, updateTarget } from "../services/updateService";
import type { GitlabProject, TargetCheck, TargetCreate, TargetItem } from "../types/deploy";
import { errorMessage, InputError } from "../utils/error";

const EMPTY_FORM = { project_id: "", project_name: "", module_name: "", windows_only: false, qc_package: true };

function Check({
  id,
  label,
  checked,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const { theme } = useThemeStore();
  return (
    <label htmlFor={id} style={{ display: "inline-flex", gap: "8px", alignItems: "center", color: disabled ? theme.colors.textMuted : theme.colors.text }}>
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} style={{ width: "16px", height: "16px", margin: 0 }} />
      {label}
      {disabled && <LockMark reason="잠김 — 아래 안내" />}
    </label>
  );
}

const LOOKUP_DELAY_MS = 400;

const QC_LABEL = "ptnbuild 패턴 QC 에 씀 (qcengine · 콘솔 cfg)";
const NEW_ENGINE_QC_NOTE = "새 엔진은 ixtehb 가 지원하지 않으면 켜도 QC 에 쓰이지 않습니다(로그 QC_ENGINE_UNUSED).";

const TARGETS_GUIDE: GuideConfig = {
  id: "update/targets@3",
  steps: [
    { target: "targets-table", title: "배포 대상", body: "켜진 엔진만 시그널이 남고 배포 트리에 들어갑니다. 편집 권한이 있으면 줄을 눌러 고치거나 지우고(꺼진 대상만), 배포 스위치로 켜고 끕니다. 스위치를 누르면 확인 창이 뜨고, 켤 때는 GitLab 상태를 먼저 확인해 문제가 있으면 막습니다. 회색 자물쇠는 바꿀 수 없는 QC 값입니다." },
    { target: "targets-add", title: "대상 추가", body: "GitLab project_id 만 넣으면 이름(주소 이름)은 GitLab 에서 읽어 옵니다. 추가한 대상은 꺼진 상태로 들어가니 확인한 뒤 켜세요." },
  ],
};

export function TargetsPage() {
  const { theme } = useThemeStore();
  const c = theme.colors;
  const { can } = useFeatures(UPDATE_APP);
  const canEdit = can(UpdateFeature.SETTINGS);
  const [items, setItems] = useState<TargetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState<TargetItem | null>(null);
  const [editForm, setEditForm] = useState({ module_name: "", windows_only: false, qc_package: true });
  const [toggling, setToggling] = useState<TargetItem | null>(null);
  const [deleting, setDeleting] = useState<TargetItem | null>(null);
  // 켜기 전 GitLab 확인 결과 — postmark 가 FIRST · 배포 때 받을 것과 같은 규칙(BE target_check)
  const [check, setCheck] = useState<{ result: TargetCheck | null; error: string | null; loading: boolean }>({
    result: null,
    error: null,
    loading: false,
  });
  // 추가 창: project_id 를 넣으면 GitLab 에서 주소 이름을 읽어 온다(패키지 이름 = 주소 이름, 표시 이름이 아님).
  // 못 읽을 때만(GitLab 연결 안 됨) 직접 넣는 칸을 연다.
  const [lookup, setLookup] = useState<{ project: GitlabProject | null; error: string | null; manual: boolean; loading: boolean }>({
    project: null,
    error: null,
    manual: false,
    loading: false,
  });
  const { error: loadError, track } = useLoadError();

  const pidValid = /^\d+$/.test(form.project_id) && Number(form.project_id) > 0;
  useEffect(() => {
    if (!adding || !pidValid) {
      setLookup({ project: null, error: null, manual: false, loading: false });
      return;
    }
    let stale = false;
    setLookup({ project: null, error: null, manual: false, loading: true });
    const timer = setTimeout(async () => {
      try {
        const project = await getGitlabProject(Number(form.project_id));
        if (stale) return;
        setLookup({ project, error: null, manual: false, loading: false });
        setForm((f) => ({ ...f, project_name: project.project_name }));
      } catch (e) {
        if (stale) return;
        const notFound = (e as { response?: { status?: number } })?.response?.status === 404;
        setLookup({ project: null, error: errorMessage(e), manual: !notFound, loading: false });
        setForm((f) => ({ ...f, project_name: "" }));
      }
    }, LOOKUP_DELAY_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [adding, pidValid, form.project_id]);

  const load = useCallback(() => {
    setLoading(true);
    track(listTargets())
      .then((p) => setItems(p.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [track]);
  useEffect(load, [load]);

  const muted = { color: c.textMuted };
  const columns: TableColumn<TargetItem>[] = [
    { key: "project_name", label: "이름", width: "170px", render: (t) => <b style={{ fontWeight: 600 }}>{t.project_name}</b> },
    { key: "project_id", label: "project_id", width: "110px", render: (t) => <span style={{ fontFamily: "monospace", ...muted }}>{t.project_id}</span> },
    { key: "module_name", label: "모듈 파일", width: "180px", render: (t) => <span style={{ fontFamily: "monospace" }}>{t.module_name}</span> },
    {
      key: "windows_only",
      label: "플랫폼",
      width: "130px",
      render: (t) => (t.windows_only ? <Chip title="TLX6.0 에 넣지 않음">Windows만</Chip> : <span style={muted}>-</span>),
    },
    {
      key: "qc_package",
      label: "QC",
      width: "110px",
      render: (t) => (
        <span title={t.qc_note || undefined}>
          {t.qc_package ? "씀" : <span style={muted}>안 씀</span>}
          {t.qc_lock && <LockMark reason={t.qc_note || "바꿀 수 없음"} />}
        </span>
      ),
    },
    {
      key: "enabled",
      label: "배포",
      width: "130px",
      render: (t) =>
        canEdit ? (
          <Switch on={t.enabled} label={`${t.project_name} 배포`} onToggle={() => void openToggle(t)} />
        ) : (
          <StatusBadge tone={t.enabled ? "success" : "muted"}>{t.enabled ? "켜짐" : "꺼짐"}</StatusBadge>
        ),
    },
    {
      key: "ready_count",
      label: "READY 시그널",
      width: "120px",
      align: "right",
      render: (t) => (t.ready_count ? <b style={{ fontWeight: 600 }}>{t.ready_count}</b> : <span style={muted}>0</span>),
    },
    { key: "rest", label: "", render: () => null },
  ];

  // 끄기 창의 READY 건수는 창을 여는 순간 다시 읽는다 — 화면을 연 뒤 autoflow 가 남긴 신호도 경고에 넣기 위해.
  // 켜기 창은 열자마자 GitLab 확인을 돌려 결과를 보여 주고, 통과 못 하면 켜기 버튼을 막는다(서버도 다시 확인한다).
  const openToggle = async (t: TargetItem) => {
    let cur = t;
    try {
      const fresh = (await listTargets()).items;
      setItems(fresh);
      cur = fresh.find((x) => x.project_id === t.project_id) ?? t;
    } catch {
      /* 목록을 못 읽어도 창은 연다 */
    }
    setToggling(cur);
    if (cur.enabled) return;
    setCheck({ result: null, error: null, loading: true });
    try {
      setCheck({ result: await checkTarget(cur.project_id), error: null, loading: false });
    } catch (e) {
      setCheck({ result: null, error: errorMessage(e), loading: false });
    }
  };

  const openEdit = (t: TargetItem) => {
    if (!canEdit) return;
    setEditing(t);
    setEditForm({ module_name: t.module_name, windows_only: t.windows_only, qc_package: t.qc_package });
  };

  const formValid = pidValid && !lookup.loading && form.project_name.trim() && form.module_name.trim();

  return (
    <PageShell
      title="배포 대상"
      description="엔진류(엔진 · 7zip) 배포 대상입니다. autoflow 는 켜진 엔진만 시그널을 남기고, postmark 는 켜진 엔진만 배포 트리에 넣습니다."
      guide={TARGETS_GUIDE}
    >
      <PagedTable
        guide="targets-table"
        nav={staticNav(items, loading)}
        columns={columns}
        rowKey={(t) => t.project_id}
        onRowClick={canEdit ? openEdit : undefined}
        empty="배포 대상이 없습니다."
        emptyHint={canEdit ? "오른쪽 위 '대상 추가'로 GitLab 프로젝트를 넣으세요." : undefined}
        error={loadError}
        onRetry={load}
        toolbar={
          <FilterBar
            right={
              canEdit && (
                <Button data-guide="targets-add" type="button" icon="plus" onClick={() => setAdding(true)}>
                  대상 추가
                </Button>
              )
            }
          >
            <span style={{ fontSize: theme.fontSize.sm, color: c.textSecondary }}>
              켜짐 <b style={{ color: c.primarySoftText, fontWeight: 600 }}>{items.filter((t) => t.enabled).length}</b> · 꺼짐 {items.filter((t) => !t.enabled).length}
              {canEdit && <span style={{ color: c.textMuted }}> — 줄을 누르면 고칩니다</span>}
            </span>
          </FilterBar>
        }
      />

      <FormModal
        isOpen={adding}
        title="배포 대상 추가"
        confirmLabel="추가"
        busyLabel="추가하는 중…"
        onClose={() => {
          setAdding(false);
          setForm(EMPTY_FORM);
        }}
        onConfirm={async () => {
          if (!formValid) throw new InputError("project_id(양의 정수) · 모듈 파일을 넣어 주세요");
          const body: TargetCreate = {
            project_id: Number(form.project_id),
            project_name: form.project_name.trim(),
            module_name: form.module_name.trim(),
            windows_only: form.windows_only,
            qc_package: form.qc_package,
          };
          await createTarget(body);
          setForm(EMPTY_FORM);
          load();
        }}
      >
        <>
          <Input id="t-pid" label="GitLab project_id" inputMode="numeric" value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} />
          <div role="status" style={{ fontSize: theme.fontSize.sm, lineHeight: 1.6 }}>
            {!pidValid && <span style={{ color: c.textMuted }}>project_id 를 넣으면 GitLab 에서 주소 이름을 읽어 옵니다.</span>}
            {lookup.loading && <span style={{ color: c.textMuted }}>GitLab 에서 읽는 중...</span>}
            {lookup.project && (
              <span style={{ color: c.text }}>
                <span style={{ color: c.success }}>✓</span> 이름 <b style={{ fontFamily: "monospace" }}>{lookup.project.project_name}</b>
                <span style={{ color: c.textMuted }}> — {lookup.project.path_with_namespace}</span>
              </span>
            )}
            {lookup.error && <span style={{ color: c.danger }}>{lookup.error}</span>}
          </div>
          {lookup.manual && (
            <Input
              id="t-name"
              label="GitLab 주소 이름 (프로젝트 URL 맨 끝 — 표시 이름 아님)"
              maxLength={64}
              value={form.project_name}
              onChange={(e) => setForm({ ...form, project_name: e.target.value })}
            />
          )}
          <Input id="t-module" label="트리 안 모듈 파일 이름 (확장자 제외)" maxLength={64} value={form.module_name} onChange={(e) => setForm({ ...form, module_name: e.target.value })} />
          <Check id="t-win" label="Windows 전용 (TLX6.0 에 넣지 않음)" checked={form.windows_only} onChange={(v) => setForm({ ...form, windows_only: v })} />
          <Check id="t-qc" label={QC_LABEL} checked={form.qc_package} onChange={(v) => setForm({ ...form, qc_package: v })} />
          <span style={{ fontSize: theme.fontSize.sm, color: c.textMuted, marginTop: "-8px" }}>{NEW_ENGINE_QC_NOTE}</span>
          <NoteBox tone="warning">
            꺼진 채로 추가합니다. 추가한 뒤 '배포'를 켜면 GitLab 에서 패키지 · zip · 모듈 파일을 먼저 받아 보고, 통과해야 켜집니다.
            project_id · 이름은 추가한 뒤 바꿀 수 없습니다.
          </NoteBox>
        </>
      </FormModal>

      <FormModal
        isOpen={editing !== null}
        title={editing ? `${editing.project_name} 수정` : ""}
        confirmLabel="저장"
        busyLabel="저장하는 중…"
        footerLeft={
          editing && (
            <span title={editing.enabled ? "배포가 켜져 있어 지울 수 없습니다 — 먼저 끄세요." : undefined}>
              <Button
                type="button"
                variant="ghost"
                disabled={editing.enabled}
                onClick={() => {
                  setDeleting(editing);
                  setEditing(null);
                }}
                style={editing.enabled ? undefined : { color: c.danger }}
              >
                이 대상 삭제
              </Button>
            </span>
          )
        }
        onClose={() => setEditing(null)}
        onConfirm={async () => {
          if (!editing) return;
          if (!editForm.module_name.trim()) throw new InputError("모듈 파일 이름을 넣어 주세요");
          await updateTarget(editing.project_id, {
            module_name: editForm.module_name.trim(),
            windows_only: editForm.windows_only,
            qc_package: editForm.qc_package,
          });
          load();
        }}
      >
        <>
          <Input id="e-module" label="트리 안 모듈 파일 이름" maxLength={64} value={editForm.module_name} onChange={(e) => setEditForm({ ...editForm, module_name: e.target.value })} />
          {editing && editForm.module_name.trim() !== editing.module_name && (
            <span style={{ color: c.warningSoftText, fontSize: theme.fontSize.sm, marginTop: "-8px" }}>다음 배포부터 트리 안 파일 이름이 바뀝니다.</span>
          )}
          {editing?.enabled &&
            (editForm.module_name.trim() !== editing.module_name || editForm.windows_only !== editing.windows_only) && (
              <NoteBox tone="warning">
                켜진 대상이라 저장할 때 GitLab 에서 zip · 모듈 파일을 먼저 받아 봅니다. 없으면 저장하지 않습니다(틀리면 postmark 배포 전체가 멈춤).
              </NoteBox>
            )}
          <Check id="e-win" label="Windows 전용 (TLX6.0 에 넣지 않음)" checked={editForm.windows_only} onChange={(v) => setEditForm({ ...editForm, windows_only: v })} />
          <Check
            id="e-qc"
            label={QC_LABEL}
            checked={editForm.qc_package}
            disabled={!!editing?.qc_lock}
            onChange={(v) => setEditForm({ ...editForm, qc_package: v })}
          />
          {editing && (
            <span
              style={{
                marginTop: "-8px",
                fontSize: theme.fontSize.sm,
                lineHeight: 1.6,
                color: !editing.qc_lock && editForm.qc_package !== editing.qc_package ? c.warningSoftText : c.textMuted,
              }}
            >
              {editing.qc_lock ? `잠김 — ${editing.qc_note}` : editing.qc_note}
            </span>
          )}
          {editing?.enabled && (
            <span style={{ fontSize: theme.fontSize.sm, color: c.textMuted, borderTop: `1px solid ${c.borderSubtle}`, paddingTop: "12px" }}>
              배포가 켜져 있어 이 대상을 지울 수 없습니다 — 먼저 끄세요. 지워도 배포 기록은 남습니다.
            </span>
          )}
        </>
      </FormModal>

      <ConfirmModal
        isOpen={deleting !== null}
        title={deleting ? `${deleting.project_name} 삭제` : ""}
        confirmLabel="삭제"
        busyLabel="지우는 중…"
        danger
        formatError={errorMessage}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteTarget(deleting.project_id);
          load();
        }}
      >
        배포 대상 목록에서 지웁니다. 이 엔진의 배포 기록은 남습니다. 다시 추가하면 남은 기록 다음 버전부터 이어서 배포합니다.
      </ConfirmModal>

      <FormModal
        isOpen={toggling !== null}
        title={toggling ? `${toggling.project_name} ${toggling.enabled ? "끄기" : "켜기"}` : ""}
        confirmLabel={toggling?.enabled ? "끄기" : "켜기"}
        danger={!!toggling?.enabled && toggling.ready_count > 0}
        confirmDisabled={!toggling?.enabled && !check.result?.ok}
        onClose={() => setToggling(null)}
        onConfirm={async () => {
          if (!toggling) return;
          await updateTarget(toggling.project_id, { enabled: !toggling.enabled });
          load();
        }}
      >
        {toggling?.enabled ? (
          <>
            <span>끄면 autoflow 가 이 엔진 신호를 더 남기지 않고, 다음 배포 트리(TES6.0 · TLX6.0)에서 이 엔진 모듈이 빠집니다.</span>
            {toggling.ready_count > 0 ? (
              <NoteBox tone="danger">지금 READY 인 이 엔진 신호 {toggling.ready_count}건 — 끄면 ENGINE_UNKNOWN 으로 실패합니다.</NoteBox>
            ) : (
              <span style={{ fontSize: theme.fontSize.sm, color: c.textMuted }}>지금 READY 인 이 엔진 신호: 0건</span>
            )}
          </>
        ) : (
          <>
            <span>켜면 다음 배포 트리에 이 엔진을 넣고, 다음 릴리스부터 autoflow 신호를 남깁니다.</span>
            {check.loading && (
              <span role="status" style={{ fontSize: theme.fontSize.sm, color: c.textMuted }}>
                GitLab 확인 중... (zip 을 받아 봅니다)
              </span>
            )}
            {check.error && <NoteBox tone="danger">{check.error}</NoteBox>}
            {check.result &&
              (check.result.ok ? (
                <NoteBox tone="success">
                  GitLab 패키지 · zip · 모듈 파일 확인
                  {"\n"}배포할 버전 <b style={{ fontFamily: "monospace" }}>{check.result.tag ?? "-"}</b>
                  {check.result.first
                    ? " — 배포 기록이 없어 GitLab 에 가장 최근 올라온 패키지를 사람 확인 없이 FIRST 로 배포합니다. 켠 뒤 처음 도는 배포(정기 · 수동 · 다른 엔진 신호 어느 것이든)에 섞여 나갑니다."
                    : " — 이 엔진의 현재 배포 태그"}
                </NoteBox>
              ) : (
                <NoteBox tone="danger">
                  켜면 postmark 배포 전체가 멈춥니다 — 먼저 고쳐 주세요.
                  {check.result.problems.map((p) => `\n· ${p}`).join("")}
                </NoteBox>
              ))}
          </>
        )}
      </FormModal>
    </PageShell>
  );
}
