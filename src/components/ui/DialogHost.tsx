import { Fragment, useEffect, useId, useRef, useState } from "react";
import {
  dialogCancelLabel,
  dialogConfirmLabel,
  finishDialog,
  getActiveDialog,
  subscribeDialogs,
  type DialogState,
} from "../../utils/dialogs";
import { useModalA11y } from "./useModalA11y";

/**
 * Host único de los diálogos de `utils/dialogs`.
 *
 * Mantiene el foco atrapado, devuelve el foco al disparador y cierra con
 * Escape. Enter envía el formulario (confirma). Se monta una sola vez en
 * `main.tsx`, junto a `NotifyHost`.
 */
export function DialogHost() {
  const [dialog, setDialog] = useState<DialogState | null>(() => getActiveDialog());

  useEffect(() => subscribeDialogs(() => setDialog(getActiveDialog())), []);

  if (!dialog) return null;
  return (
    <Fragment key={dialog.id}>
      <DialogView dialog={dialog} />
    </Fragment>
  );
}

function DialogView({ dialog }: { dialog: DialogState }) {
  const titleId = useId();
  const descriptionId = useId();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const [value, setValue] = useState(dialog.defaultValue ?? "");

  const isPrompt = dialog.kind === "prompt";
  const cancel = () => finishDialog(isPrompt ? null : false);
  const confirm = () => {
    if (isPrompt) {
      if (dialog.required && !value.trim()) return;
      finishDialog(value);
      return;
    }
    finishDialog(true);
  };

  const { dialogRef } = useModalA11y({
    open: true,
    onClose: cancel,
    initialFocusRef: isPrompt ? inputRef : confirmRef,
  });

  const cancelLabel = dialogCancelLabel(dialog);
  const confirmLabel = dialogConfirmLabel(dialog);
  const confirmDisabled = isPrompt && dialog.required && !value.trim();

  return (
    <div className="vbe-overlay vbe-overlay-above" data-vb-dialog={dialog.kind}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={dialog.message ? descriptionId : undefined}
        tabIndex={-1}
        className="vbe-modal max-w-md outline-none"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            confirm();
          }}
        >
          <div className="vbe-modal-header">
            <div className="min-w-0">
              <h2 id={titleId} className="vbe-modal-title">{dialog.title}</h2>
              {dialog.message && (
                <p id={descriptionId} className="vbe-modal-sub whitespace-pre-line">{dialog.message}</p>
              )}
            </div>
          </div>

          {isPrompt && (
            <div className="vbe-modal-body space-y-1.5">
              {dialog.label && (
                <label htmlFor={inputId} className="vbe-label">{dialog.label}</label>
              )}
              <input
                id={inputId}
                ref={inputRef}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder={dialog.placeholder}
                className="vbe-field"
                autoComplete="off"
                aria-required={dialog.required ? "true" : undefined}
              />
            </div>
          )}

          <div className="vbe-modal-footer is-end">
            <button type="button" onClick={cancel} className="vbe-btn">
              {cancelLabel}
            </button>
            <button
              ref={confirmRef}
              type="submit"
              disabled={confirmDisabled}
              className={`vbe-btn ${dialog.danger ? "vbe-btn-danger" : "vbe-btn-primary"}`}
            >
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default DialogHost;
