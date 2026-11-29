/**
 * P1-19 cierre: validacion y construccion del embed de SoundCloud.
 * No carga SDKs ni scripts externos; solo genera la URL del iframe oficial.
 */

export function normalizeSoundcloudUrl(value?: string): string {
  const raw = (value || "").trim();
  if (!raw || raw.length > 2048) return "";
  if (/[\u0000-\u0020\u007f<>"']/.test(raw)) return "";

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return "";
  }

  if (parsed.protocol !== "https:") return "";
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  if (host !== "soundcloud.com" && host !== "on.soundcloud.com") return "";
  if (parsed.username || parsed.password) return "";

  const path = parsed.pathname.replace(/^\/+|\/+$/g, "");
  if (!path) return "";

  return `https://${host}/${path}`;
}

export function normalizeSoundcloudColor(value?: string): string {
  const hex = (value || "").trim().replace(/^#/, "");
  return /^[0-9a-fA-F]{6}$/.test(hex) ? hex.toLowerCase() : "";
}

export function normalizeSoundcloudHeight(value?: number | string): 166 | 300 | 450 {
  const height = Number(value);
  return height === 300 || height === 450 ? height : 166;
}

export function soundcloudEmbedUrl(url?: string, color?: string): string {
  const safe = normalizeSoundcloudUrl(url);
  if (!safe) return "";

  const params = new URLSearchParams({
    url: safe,
    auto_play: "false",
    hide_related: "true",
    show_comments: "false",
    show_user: "true",
    show_reposts: "false",
    visual: "false",
  });

  const safeColor = normalizeSoundcloudColor(color);
  if (safeColor) params.set("color", safeColor);

  return `https://w.soundcloud.com/player/?${params.toString()}`;
}
