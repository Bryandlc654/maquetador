

export function syncEditorPageUrl(pageId?: string) {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    if (pageId && !pageId.startsWith("page-") && pageId !== "default-home") {
      url.searchParams.set("velocita_post_id", pageId);
    } else {
      url.searchParams.delete("velocita_post_id");
    }
    window.history.replaceState({}, "", url.toString());
  } catch {
    /* URL no disponible */
  }
}
