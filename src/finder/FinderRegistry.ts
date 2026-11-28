export type FinderCategory = "page" | "post" | "template" | "widget" | "setting" | "action";

export interface FinderCommand {
  id: string;
  title: string;
  description?: string;
  category: FinderCategory;
  keywords?: string[];
  shortcut?: string;
  run: () => void | Promise<void>;
}

export interface FinderSearchResult {
  command: FinderCommand;
  score: number;
}

const CATEGORY_ORDER: Record<FinderCategory, number> = {
  page: 0,
  post: 1,
  template: 2,
  widget: 3,
  setting: 4,
  action: 5,
};

function normalize(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

class FinderRegistry {
  private commands: FinderCommand[] = [];
  private snapshot: FinderCommand[] = [];
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this.snapshot;

  setCommands = (commands: FinderCommand[]) => {
    this.commands = Array.isArray(commands) ? commands.slice() : [];
    this.snapshot = this.commands;
    this.listeners.forEach((listener) => listener());
  };

  getAll = () => this.snapshot;

  search = (query: string): FinderCommand[] => {
    const q = normalize(query);
    if (!q) {
      return this.commands
        .slice()
        .sort((a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category] || a.title.localeCompare(b.title))
        .slice(0, 60);
    }

    const tokens = q.split(/\s+/).filter(Boolean);
    const scored: FinderSearchResult[] = [];

    for (const command of this.commands) {
      const title = normalize(command.title);
      const description = normalize(command.description);
      const keywords = normalize((command.keywords || []).join(" "));
      const category = normalize(command.category);
      let score = 0;
      let matchedAll = true;

      for (const token of tokens) {
        let tokenScore = 0;
        if (title === token) tokenScore = 140;
        else if (title.startsWith(token)) tokenScore = 110;
        else if (title.includes(token)) tokenScore = 80;
        else if (keywords.includes(token)) tokenScore = 55;
        else if (description.includes(token)) tokenScore = 35;
        else if (category.includes(token)) tokenScore = 20;

        if (!tokenScore) {
          matchedAll = false;
          break;
        }
        score += tokenScore;
      }

      if (matchedAll) scored.push({ command, score });
    }

    return scored
      .sort(
        (a, b) =>
          b.score - a.score ||
          CATEGORY_ORDER[a.command.category] - CATEGORY_ORDER[b.command.category] ||
          a.command.title.localeCompare(b.command.title),
      )
      .slice(0, 50)
      .map((entry) => entry.command);
  };
}

export const finderRegistry = new FinderRegistry();
