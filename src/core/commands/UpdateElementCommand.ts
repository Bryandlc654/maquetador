import { Command } from './Command';
import { useCanvasStore } from '../../store/canvasStore';
import { PageElement } from '../../types';

export class UpdateElementCommand implements Command {
  private id: string;
  private previous: Partial<PageElement>;
  private updated: Partial<PageElement>;

  constructor(id: string, previous: Partial<PageElement>, updated: Partial<PageElement>) {
    this.id = id;
    this.previous = previous;
    this.updated = updated;
  }

  execute() {
    useCanvasStore.getState().updateElement(this.id, this.updated);
  }

  undo() {
    useCanvasStore.getState().updateElement(this.id, this.previous);
  }
}
