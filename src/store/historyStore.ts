import { create } from 'zustand';
import { Command } from '../core/commands/Command';

interface HistoryState {
  past: Command[];
  future: Command[];
  executeCommand: (command: Command) => void;
  undo: () => void;
  redo: () => void;
  clearHistory: () => void;
}

const MAX_HISTORY = 50;

export const useHistoryStore = create<HistoryState>((set, get) => ({
  past: [],
  future: [],
  executeCommand: (command: Command) => {
    command.execute();
    set((state) => {
      const past = [...state.past, command];
      if (past.length > MAX_HISTORY) past.shift();
      return { past, future: [] };
    });
  },
  undo: () => {
    const { past, future } = get();
    if (past.length === 0) return;
    const command = past[past.length - 1];
    command.captureRedo?.();
    command.undo();
    const newPast = past.slice(0, past.length - 1);
    set({ past: newPast, future: [command, ...future] });
  },
  redo: () => {
    const { past, future } = get();
    if (future.length === 0) return;
    const command = future[0];
    command.execute();
    const newFuture = future.slice(1);
    set({ past: [...past, command], future: newFuture });
  },
  clearHistory: () => set({ past: [], future: [] }),
}));
