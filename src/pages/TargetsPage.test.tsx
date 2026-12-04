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
});
