import type { GuideConfig } from "@common/components/GuideTour";
import { PageShell } from "../components/PageShell";
import { EnginePanel } from "../panels/EnginePanel";
import { PatternPanel } from "../panels/PatternPanel";

const STATUS_GUIDE: GuideConfig = {
  id: "update/status",
  steps: [
    { target: "sidebar", title: "메뉴", body: "배포 상태(배포 현황 · 배포 기록)와 배포 설정(배포 대상 · 데몬 정책)으로 나뉩니다." },
    { target: "update-engine", title: "엔진", body: "엔진마다 지금 배포된 태그와 가장 최근 시그널 상태입니다. GitLab 에 릴리스하면 autoflow 가 시그널을 남기고 postmark 가 배포합니다. 아래 표는 시그널 목록입니다." },
    { target: "update-pattern", title: "패턴", body: "정기 배포 시각과 오늘 배포했는지, 그리고 빌드 · 배포 요청의 진행 상태입니다." },
    { target: "update-request", title: "빌드 · 배포 요청", body: "정기 배포를 기다리지 않고 그날 패턴을 내보낼 때 누릅니다. 빌드 · QC 를 통과하면 postmark 가 배포하고, 하나가 끝날 때까지 새 요청은 받지 않습니다." },
  ],
};

/** 배포 현황 — 왼쪽 엔진, 오른쪽 패턴. 좁은 화면에서는 위아래로 쌓인다. */
export function StatusPage() {
  return (
    <PageShell title="배포 현황" guide={STATUS_GUIDE}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(560px, 1fr))",
          gap: "20px",
          flex: 1,
          minHeight: 0,
          alignItems: "stretch",
        }}
      >
        <EnginePanel />
        <PatternPanel />
      </div>
    </PageShell>
  );
}
