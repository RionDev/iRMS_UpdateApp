import { Button } from "@common/components/Button";
import { Modal } from "@common/components/Modal";
import { useThemeStore } from "@common/stores/themeStore";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { errorMessage } from "../utils/error";
import { NoteBox } from "./NoteBox";

/**
 * 입력이 있는 창(대상 추가 · 수정 · 켜고 끄기 · 정책 저장) — common ConfirmModal 과 같은 흐름(처음 포커스 취소, 실패하면 창 안 빨간 상자,
 * 닫지 않음)에 폭 520 과 아래 줄 왼쪽 자리(`footerLeft`, 예: 이 대상 삭제)를 더했다.
 */
export function FormModal({
  isOpen,
  title,
  children,
  confirmLabel,
  busyLabel,
  danger = false,
  confirmDisabled = false,
  footerLeft,
  onConfirm,
  onClose,
}: {
  isOpen: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  danger?: boolean;
  confirmDisabled?: boolean;
  footerLeft?: ReactNode;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const { theme } = useThemeStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setBusy(false);
    const t = window.setTimeout(() => cancelRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [isOpen]);

  const close = () => {
    if (busy) return;
    onClose();
  };
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      setBusy(false);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title={title} maxWidth={520}>
      <div style={{ display: "flex", flexDirection: "column", gap: "14px", fontSize: theme.fontSize.base, lineHeight: 1.7, color: theme.colors.textSecondary }}>
        {children}
        {error && <NoteBox tone="danger">{error}</NoteBox>}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "24px" }}>
        {footerLeft}
        <span style={{ flex: 1 }} />
        <Button ref={cancelRef} type="button" variant="secondary" onClick={close} disabled={busy}>
          취소
        </Button>
        <Button type="button" variant={danger ? "danger" : "primary"} onClick={run} busy={busy} busyLabel={busyLabel} disabled={confirmDisabled}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
