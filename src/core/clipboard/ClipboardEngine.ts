import { PageElement } from '../../types';

interface ClipboardPayload {
  velocita: string;
  type: 'element' | 'elements' | 'style';
  data: PageElement | PageElement[] | unknown;
  sourcePageId?: string;
  copiedAt?: number;
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function withNewIds(element: PageElement): PageElement {
  return {
    ...deepClone(element),
    id: `el-${crypto.randomUUID().replace(/-/g, '').substring(0, 12)}`,
    children: element.children ? element.children.map(withNewIds) : undefined,
  };
}

function normalizePayload(payload: unknown): PageElement[] {
  if (!payload || typeof payload !== 'object') return [];
  const data = payload as ClipboardPayload;
  if (data.velocita !== '1.0') return [];
  if (data.type === 'element' && data.data && typeof data.data === 'object') {
    return [data.data as PageElement];
  }
  if (data.type === 'elements' && Array.isArray(data.data)) {
    return (data.data as PageElement[]).filter((element) => element && typeof element === 'object' && element.id && element.type);
  }
  return [];
}

export class ClipboardEngine {
  private static memory: ClipboardPayload | null = null;

  static async copyElements(elements: PageElement[], sourcePageId?: string): Promise<boolean> {
    const copied = elements.map((element) => deepClone(element));
    if (!copied.length) return false;
    const payload: ClipboardPayload = {
      velocita: '1.0',
      type: 'elements',
      data: copied,
      sourcePageId,
      copiedAt: Date.now(),
    };
    this.memory = payload;

    try {
      await navigator.clipboard.writeText(JSON.stringify(payload));
    } catch {
      // Clipboard permissions can be denied; the in-memory payload still
      // allows copy/paste inside the editor and across pages.
    }
    return true;
  }

  static async copyElement(element: PageElement, sourcePageId?: string): Promise<boolean> {
    return this.copyElements([element], sourcePageId);
  }

  static async pasteElements(): Promise<PageElement[]> {
    let payload: PageElement[] = [];

    try {
      const text = await navigator.clipboard.readText();
      const parsed = text ? JSON.parse(text) : null;
      payload = normalizePayload(parsed);
    } catch {
      // Ignore clipboard read failures and use the in-memory copy.
    }

    if (!payload.length && this.memory) {
      payload = normalizePayload(this.memory);
    }

    return payload.map((element) => withNewIds(element));
  }

  static async pasteElement(): Promise<PageElement | null> {
    const elements = await this.pasteElements();
    return elements[0] || null;
  }

  static hasMemoryElements(): boolean {
    return !!this.memory && Array.isArray(this.memory.data) && this.memory.data.length > 0;
  }

  static getMemoryCount(): number {
    if (!this.memory) return 0;
    if (this.memory.type === 'element') return 1;
    return Array.isArray(this.memory.data) ? this.memory.data.length : 0;
  }

  static clear(): void {
    this.memory = null;
  }
}
