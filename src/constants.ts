/** 상태값 숫자 → 화면 라벨 · 색. 숫자 뜻은 iRMS_DB irms-db/ddl/14-deploy.sql COMMENT 와 같다. 색은 common StatusBadge tone. */
import type { StatusMeta } from "@common/components/StatusBadge";

export type { StatusMeta };

export const SIGNAL_STATUS: Record<number, StatusMeta> = {
  1: { label: "READY", tone: "info" },
  2: { label: "TAKEN", tone: "warning" },
  3: { label: "DONE", tone: "success" },
  4: { label: "FAILED", tone: "danger" },
};

/** FIRST 는 상태가 아니라 구분 — 회색 꼬리표(common Chip) */
export const FIRST_LABEL = "FIRST";
export const FIRST_TITLE = "QC 도입 전 태그로 처음 배포한 기록 (postmark 가 GitLab 최신 태그로 배포)";

export const REQUEST_STATUS: Record<number, StatusMeta> = {
  1: { label: "요청", tone: "muted" },
  2: { label: "빌드 중", tone: "warning" },
  3: { label: "배포 대기", tone: "info" },
  4: { label: "배포 중", tone: "warning" },
  5: { label: "완료", tone: "success" },
  6: { label: "실패", tone: "danger" },
};

/** 배포 기록 계기 — 상태가 아니라 구분이라 회색 꼬리표 */
export const LOG_TRIGGER: Record<number, string> = {
  1: "정시",
  2: "시그널",
  3: "수동",
};

export const LOG_RESULT: Record<number, StatusMeta> = {
  1: { label: "DONE", tone: "success" },
  2: { label: "FAILED", tone: "danger" },
};

/** 진행 중이면 화면을 15초마다 다시 읽는다 (패턴 수동 요청) */
export const REQUEST_POLL_MS = 15_000;

/** QA 가 publish 폴더를 가져가는 시각 */
export const QA_PICKUP = "12:00";
