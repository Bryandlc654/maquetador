import { Command } from './Command';
import { useCanvasStore } from '../../store/canvasStore';
import { PageElement } from '../../types';

/**
 * Snapshot history command.
 *
 * The editor records the element tree *before* a structural change
 * (add/delete/move/import...). Undo restores that snapshot. The "after"
 * state is captured lazily right before the first undo so redo can bring
 * the change back instead of restoring the same old snapshot.
 */
export class SnapshotCommand implements Command {
  private previous: PageElement[];
  private redoState: PageElement[] | null;

  constructor(previous: PageElement[], redoState: PageElement[] | null = null) {
    this.previous = previous;
    this.redoState = redoState;
  }

  execute() {
    // The change itself has already been applied by the caller. Re-applying
    // the "after" snapshot is only needed for redo.
    if (this.redoState) {
      useCanvasStore.getState().setElements(this.redoState);
    }
  }

  undo() {
    useCanvasStore.getState().setElements(this.previous);
  }

  captureRedo() {
    if (!this.redoState) {
      this.redoState = useCanvasStore.getState().elements;
    }
  }
}
