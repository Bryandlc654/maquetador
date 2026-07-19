import { PageElement, CURRENT_SCHEMA_VERSION } from "../types";

function migrateV0ToV1(elements: PageElement[]): PageElement[] {
  return elements.map((el) => ({
    ...el,
    schemaVersion: 1,
    children: el.children ? migrateV0ToV1(el.children) : undefined,
  }));
}

const MIGRATIONS: Record<number, (elements: PageElement[]) => PageElement[]> = {
  0: migrateV0ToV1,
};

export function migrateElements(elements: PageElement[]): PageElement[] {
  if (!Array.isArray(elements) || elements.length === 0) return elements;

  let currentVersion = elements[0]?.schemaVersion ?? 0;

  if (currentVersion === CURRENT_SCHEMA_VERSION) return elements;

  let migrated = elements;
  while (currentVersion < CURRENT_SCHEMA_VERSION) {
    const migration = MIGRATIONS[currentVersion];
    if (!migration) {
      console.warn(`[Velocita] No migration found from v${currentVersion}, skipping`);
      break;
    }
    migrated = migration(migrated);
    currentVersion = migrated[0]?.schemaVersion ?? currentVersion + 1;
  }

  return migrated;
}
