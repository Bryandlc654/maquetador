export interface Command {
  execute(): void;
  undo(): void;
  /**
   * Optional hook invoked by the history manager right before an undo.
   * Commands that only know their "before" state can use it to capture the
   * current state so redo can restore it later.
   */
  captureRedo?(): void;
}
