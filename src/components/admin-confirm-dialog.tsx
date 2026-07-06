"use client";

import type { ReactNode } from "react";
import {
  adminCard,
  adminModalCancelButtonClass,
  adminModalDangerButtonClass,
} from "../lib/admin-ui";

type AdminConfirmDialogProps = {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function AdminConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Supprimer",
  cancelLabel = "Annuler",
  busy = false,
  onConfirm,
  onCancel,
}: AdminConfirmDialogProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label={cancelLabel}
        onClick={onCancel}
        disabled={busy}
      />
      <div
        className={`relative w-full max-w-sm ${adminCard} p-5 shadow-xl`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-title"
      >
        <h2
          id="admin-confirm-title"
          className="text-sm font-bold text-zinc-900 dark:text-white"
        >
          {title}
        </h2>
        {description ? (
          <div className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            {description}
          </div>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className={adminModalCancelButtonClass}
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={adminModalDangerButtonClass}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Suppression…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
