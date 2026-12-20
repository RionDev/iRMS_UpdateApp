import type { GuideConfig } from "@common/components/GuideTour";
import { PageShell } from "../components/PageShell";
import { EnginePanel } from "../panels/EnginePanel";
import { PatternPanel } from "../panels/PatternPanel";

const STATUS_GUIDE: GuideConfig = {
  id: "update/status@2",
  steps: [
    { target: "sidebar", title: "메뉴", body: "배포 상태(배포 현황 · 패턴 빌드 · 배포 기록)와 배포 설정(배포 대상 · 데몬 정책)으로 나뉩니다." },
    { target: "update-engine", title: "지금 배포된 엔진", body: "엔진마다 지금 배포된 태그입니다. 가장 최근 시그널이 끝나지 않았거나 master 파이프라인이 실패했으면 그 상태가 옆에 붙습니다." },
    { target: "update-signals", title: "배포 시그널", body: "GitLab 에 릴리스하면 autoflow 가 시그널을 남기고 postmark 가 배포합니다. 엔진 · 상태 · 구분으로 거릅니다." },
    { target: "update-pattern", title: "패턴", body: "정기 배포 시각과 오늘 배포했는지, 마지막 빌드 · 배포 요청입니다. 요청은 패턴 빌드 화면에서 합니다." },
    { target: "update-recent", title: "최근 패턴 배포", body: "정기 · 수동 패턴 배포 최근 몇 건입니다. 전체와 바뀐 것은 배포 기록에서 봅니다." },
  ],
};

/** 배포 현황 — 왼쪽 엔진, 오른쪽 패턴. 보기만 한다(패턴 요청은 패턴 빌드 화면). 좁은 화면에서는 위아래로 쌓인다. */
export function StatusPage() {
  return (
    <PageShell
      title="배포 현황"
      description="엔진 · 패턴이 지금 어디까지 배포됐는지 봅니다. 엔진은 GitLab 릴리스 시그널로, 패턴은 정기 시각이나 패턴 빌드 요청으로 postmark 가 내보냅니다."
      guide={STATUS_GUIDE}
    >
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(520px, 1fr))", gap: "16px", flex: 1, minHeight: 0 }}>
        <EnginePanel />
        <PatternPanel />
      </div>
    </PageShell>
  );
}
