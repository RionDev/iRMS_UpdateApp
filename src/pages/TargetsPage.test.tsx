// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as svc from "../services/updateService";
import type { TargetItem } from "../types/deploy";
import { TargetsPage } from "./TargetsPage";

vi.mock("@common/hooks/useFeatures", () => ({ useFeatures: () => ({ can: () => true, loaded: true, features: [] }) }));
vi.mock("../components/PageShell", () => ({ PageShell: ({ children }: { children: unknown }) => <div>{children as never}</div> }));
vi.mock("../services/updateService");

const target = (over: Partial<TargetItem>): TargetItem =>
  ({
    project_id: 1,
    project_name: "ixtepe",
    module_name: "pe_mod",
    windows_only: false,
    qc_package: true,
    qc_lock: null,
    qc_note: "",
    enabled: true,
    ready_count: 0,
    ...over,
  }) as TargetItem;

beforeEach(() => {
  vi.mocked(svc.listTargets).mockResolvedValue({
    items: [target({}), target({ project_id: 2, project_name: "ixteold", module_name: "old_mod", enabled: false })],
    next_cursor: null,
    snapshot_idx: 0,
    total: 2,
  } as never);
  vi.mocked(svc.deleteTarget).mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const renderPage = () => render(<MemoryRouter><TargetsPage /></MemoryRouter>);

describe("배포 대상", () => {
  it("켜고 끄는 칸 이름은 '배포'", async () => {
    renderPage();
    await screen.findByText("ixtepe");
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toContain("배포");
    expect(headers).not.toContain("사용");
    expect(screen.getByLabelText("ixtepe 배포")).toBeInTheDocument();
  });

  it("켜진 대상은 삭제 버튼이 막혀 있고 먼저 끄라고 안내", async () => {
    renderPage();
    fireEvent.click(await screen.findByText("ixtepe"));
    expect(await screen.findByRole("button", { name: "이 대상 삭제" })).toBeDisabled();
    expect(screen.getByText(/먼저 끄/)).toBeInTheDocument();
  });

  it("꺼진 대상은 확인 후 삭제", async () => {
    renderPage();
    fireEvent.click(await screen.findByText("ixteold"));
    const del = await screen.findByRole("button", { name: "이 대상 삭제" });
    expect(del).not.toBeDisabled();
    fireEvent.click(del);
    const dialog = await screen.findByText(/배포 기록은 남습니다/);
    fireEvent.click(within(dialog.closest("[role=dialog]") ?? document.body).getByRole("button", { name: "삭제" }));
    await waitFor(() => expect(svc.deleteTarget).toHaveBeenCalledWith(2));
  });

  it("추가: project_id 만 넣으면 GitLab 주소 이름으로 등록", async () => {
    vi.mocked(svc.getGitlabProject).mockResolvedValue({ project_id: 133, project_name: "ixtedir", path_with_namespace: "developer/artifact/ixtedir" });
    vi.mocked(svc.createTarget).mockResolvedValue(target({ project_id: 133, project_name: "ixtedir" }));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "+ 대상 추가" }));
    expect(document.getElementById("t-name")).toBeNull();
    fireEvent.change(document.getElementById("t-pid")!, { target: { value: "133" } });
    expect(await screen.findByText(/developer\/artifact\/ixtedir/)).toBeInTheDocument();
    fireEvent.change(document.getElementById("t-module")!, { target: { value: "ixtedir" } });
    fireEvent.click(screen.getByRole("button", { name: "추가" }));
    await waitFor(() =>
      expect(svc.createTarget).toHaveBeenCalledWith({ project_id: 133, project_name: "ixtedir", module_name: "ixtedir", windows_only: false, qc_package: true }),
    );
  });

  it("추가: GitLab 에 없는 id 면 이름 칸을 열지 않고 막는다", async () => {
    vi.mocked(svc.getGitlabProject).mockRejectedValue({ isAxiosError: true, response: { status: 404, data: { detail: "GitLab 에 프로젝트 7 가 없습니다" } } });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "+ 대상 추가" }));
    fireEvent.change(document.getElementById("t-pid")!, { target: { value: "7" } });
    expect(await screen.findByText(/프로젝트 7 가 없습니다/)).toBeInTheDocument();
    expect(document.getElementById("t-name")).toBeNull();
  });

  it("추가: GitLab 을 못 읽으면 주소 이름을 직접 넣는 칸이 열린다", async () => {
    vi.mocked(svc.getGitlabProject).mockRejectedValue({ isAxiosError: true, response: { status: 503, data: { detail: "설정이 없어 GitLab 프로젝트를 읽을 수 없습니다" } } });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "+ 대상 추가" }));
    fireEvent.change(document.getElementById("t-pid")!, { target: { value: "133" } });
    expect(await screen.findByText(/주소 이름 \(프로젝트 URL 맨 끝/)).toBeInTheDocument();
    expect(document.getElementById("t-name")).not.toBeNull();
  });
});
