"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
  returnFocus,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => boolean;
  onCancel: () => void;
  returnFocus?: HTMLElement | null;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const settled = useRef(false);
  const titleId = useId();
  const descriptionId = useId();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    cancelButton.current?.focus();
    return () => dialog?.close();
  }, []);

  function finish() {
    settled.current = true;
    dialogRef.current?.close();
    returnFocus?.focus();
  }

  function cancel() {
    if (settled.current) return;
    finish();
    onCancel();
  }

  function confirm() {
    if (settled.current) return;
    if (onConfirm()) finish();
    else setFailed(true);
  }

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        cancel();
      }}
    >
      <div className="stack">
        <h2 id={titleId}>{title}</h2>
        <div id={descriptionId} className="stack">
          {children}
        </div>
        {failed && (
          <p className="notice notice-error" role="alert">
            変更を保存できませんでした。保存設定や空き容量を確認してから、もう一度お試しください。
          </p>
        )}
        <div className="form-actions">
          <button
            ref={cancelButton}
            className="button button-secondary"
            type="button"
            onClick={cancel}
          >
            やめる
          </button>
          <button className="button button-danger" type="button" onClick={confirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
