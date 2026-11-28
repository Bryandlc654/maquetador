/**
 * Traducciones del editor.
 *
 * Los textos se escriben en espanol (idioma de origen) y se envuelven en
 * __("texto"). PHP pasa en window.velocitaI18n el diccionario del idioma del
 * usuario (languages/velocita-builder-{locale}.json); si no hay traduccion
 * se muestra el texto original. Para extraerlos: npm run i18n:pot.
 */
type Dictionary = Record<string, string>;

function dictionary(): Dictionary {
  const data = typeof window !== "undefined" ? (window as unknown as { velocitaI18n?: unknown }).velocitaI18n : undefined;
  return data && typeof data === "object" && !Array.isArray(data) ? (data as Dictionary) : {};
}

const translations = dictionary();

/** Devuelve la traduccion de `text` o el propio texto si no existe. */
export function __(text: string): string {
  const translated = translations[text];
  return typeof translated === "string" && translated !== "" ? translated : text;
}

/** __() con marcadores %s / %d sustituidos en orden. */
export function sprintf(text: string, ...args: Array<string | number>): string {
  let i = 0;
  return __(text).replace(/%[sd]/g, () => String(args[i++] ?? ""));
}
