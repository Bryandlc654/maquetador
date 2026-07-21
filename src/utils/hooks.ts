type HookCallback = (...args: any[]) => any;
type FilterCallback = (value: any, ...args: any[]) => any;

interface Hooks {
  actions: Map<string, HookCallback[]>;
  filters: Map<string, FilterCallback[]>;
}

const hooks: Hooks = { actions: new Map(), filters: new Map() };

export function addAction(hook: string, callback: HookCallback) {
  const list = hooks.actions.get(hook) || [];
  list.push(callback);
  hooks.actions.set(hook, list);
}

export function doAction(hook: string, ...args: any[]) {
  const list = hooks.actions.get(hook);
  if (list) list.forEach((cb) => cb(...args));
}

export function addFilter(hook: string, callback: FilterCallback) {
  const list = hooks.filters.get(hook) || [];
  list.push(callback);
  hooks.filters.set(hook, list);
}

export function applyFilters(hook: string, value: any, ...args: any[]): any {
  const list = hooks.filters.get(hook);
  if (!list) return value;
  let result = value;
  list.forEach((cb) => { result = cb(result, ...args); });
  return result;
}

// Built-in hooks:
// Actions:
//   velocita/editor/ready        — editor initialized
//   velocita/element/selected    — element selected (element)
//   velocita/element/deselected  — element deselected
//   velocita/element/created     — element created (element)
//   velocita/element/deleted     — element deleted (id)
//   velocita/element/updated     — element updated (id, partial)
//   velocita/save/before         — before save (pageData)
//   velocita/save/after          — after save (result)
//
// Filters:
//   velocita/inspector/tabs      — modify inspector tab list
//   velocita/widgets/list        — modify available widgets list
//   velocita/render/content      — modify rendered element content
//   velocita/style/defaults      — modify default styles

// Expose to window for external plugins
if (typeof window !== "undefined") {
  (window as any).velocitaHooks = { addAction, doAction, addFilter, applyFilters };
}
