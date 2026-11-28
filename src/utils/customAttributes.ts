import type { ElementCustomAttribute } from "../types";

/** P1-08: solo se permiten atributos de datos y accesibilidad. */
export const CUSTOM_ATTRIBUTE_NAME_RE = /^(data|aria)-[a-z0-9_.:-]+$/;

export function normalizeCustomAttributeName(value: string): string {
  return String(value || "").trim().toLowerCase();
}

export function isValidCustomAttributeName(value: string): boolean {
  return CUSTOM_ATTRIBUTE_NAME_RE.test(normalizeCustomAttributeName(value));
}

/** Convierte los pares del editor en props de React ya validados. */
export function customAttributesToProps(
  attributes: ElementCustomAttribute[] | undefined,
): Record<string, string> {
  const props: Record<string, string> = {};
  for (const attribute of attributes || []) {
    const name = normalizeCustomAttributeName(attribute?.name || "");
    if (!isValidCustomAttributeName(name)) continue;
    if (isReservedCustomAttribute(name)) continue;
    props[name] = String(attribute?.value ?? "");
  }
  return props;
}

/** Nombres internos que el editor usa para seleccionar y arrastrar. */
export function isReservedCustomAttribute(name: string): boolean {
  return (
    name === "data-el-id" ||
    name === "data-ref-id" ||
    name === "data-selected" ||
    name.startsWith("data-vb-")
  );
}

/** CSS de página seguro para inyectar en el editor. */
export function sanitizePageCss(value: string): string {
  return String(value || "")
    .replace(/<\/?style/gi, "")
    .replace(/<script/gi, "")
    .replace(/<\//gi, "")
    .slice(0, 50000);
}
