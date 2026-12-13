import { describe, expect, it } from "vitest";
import type { ElementStyle, GlobalClass } from "../../src/types";
import {
  buildInlineStyle,
  getDefaultStyle,
  getMergedClassStyles,
} from "../../src/utils/styleBuilder";
import {
  normalizeSoundcloudColor,
  normalizeSoundcloudHeight,
  normalizeSoundcloudUrl,
  soundcloudEmbedUrl,
} from "../../src/utils/soundcloud";

function style(overrides: Partial<ElementStyle>): ElementStyle {
  return { ...getDefaultStyle(), ...overrides } as ElementStyle;
}

describe("buildInlineStyle", () => {
  it("omite valores neutros y aplica los visibles", () => {
    const result = buildInlineStyle(
      style({
        backgroundColor: "transparent",
        textColor: "#222222",
        fontSize: "18px",
        paddingTop: "12px",
        borderRadius: "0",
        position: "static",
      }),
    );

    expect(result.backgroundColor).toBeUndefined();
    expect(result.color).toBe("#222222");
    expect(result.fontSize).toBe("18px");
    expect(result.paddingTop).toBe("12px");
    expect(result.borderRadius).toBeUndefined();
    expect(result.position).toBeUndefined();
  });

  it("convierte imágenes en url() pero respeta gradientes", () => {
    expect(
      buildInlineStyle(style({ backgroundImage: "https://x.test/a.png" })).backgroundImage,
    ).toBe("url(https://x.test/a.png)");
    expect(
      buildInlineStyle(style({ backgroundImage: "linear-gradient(red, blue)" })).backgroundImage,
    ).toBe("linear-gradient(red, blue)");
  });

  it("combina sombra y overlay de fondo", () => {
    const result = buildInlineStyle(
      style({ boxShadow: "0 2px 4px rgba(0,0,0,.2)", backgroundOverlay: "rgba(0,0,0,.4)" }),
    );
    expect(result.boxShadow).toBe("0 2px 4px rgba(0,0,0,.2), inset 0 0 0 9999px rgba(0,0,0,.4)");
  });

  it("compone transformaciones y números", () => {
    const result = buildInlineStyle(
      style({
        rotate: "45deg",
        scale: "1.1",
        translateX: "10px",
        opacity: "0.5",
        zIndex: "3",
      } as Partial<ElementStyle>),
    );
    expect(result.transform).toContain("rotate(45deg)");
    expect(result.transform).toContain("scale(1.1)");
    expect(result.transform).toContain("translateX(10px)");
    expect(result.opacity).toBe(0.5);
    expect(result.zIndex).toBe(3);
  });
});

describe("getDefaultStyle", () => {
  it("devuelve valores base y aplica overrides", () => {
    const base = getDefaultStyle();
    expect(base.paddingTop).toBeTypeOf("string");
    expect(base.textAlign).toBe("left");
    const custom = getDefaultStyle({ textAlign: "center", paddingTop: "4px" });
    expect(custom.textAlign).toBe("center");
    expect(custom.paddingTop).toBe("4px");
  });

  it("no muta el objeto de overrides", () => {
    const overrides: Partial<ElementStyle> = { textColor: "#123456" };
    getDefaultStyle(overrides);
    expect(overrides).toEqual({ textColor: "#123456" });
  });
});

describe("getMergedClassStyles", () => {
  it("fusiona solo las clases asignadas en orden de prioridad", () => {
    const merged = getMergedClassStyles(
      { classes: ["a", "b"] } as Partial<ElementStyle>,
      [
        { id: "a", name: "A", styles: { textColor: "#111111", fontSize: "10px" } },
        { id: "b", name: "B", styles: { textColor: "#222222" } },
        { id: "c", name: "C", styles: { textColor: "#333333" } },
      ] as GlobalClass[],
    );
    expect(merged.textColor).toBe("#222222");
    expect(merged.fontSize).toBe("10px");
  });
});

describe("SoundCloud", () => {
  it("acepta solo URLs https de SoundCloud", () => {
    expect(normalizeSoundcloudUrl("https://soundcloud.com/artist/track")).toBe(
      "https://soundcloud.com/artist/track",
    );
    expect(normalizeSoundcloudUrl("https://www.soundcloud.com/artist/track/")).toBe(
      "https://soundcloud.com/artist/track",
    );
    expect(normalizeSoundcloudUrl("https://on.soundcloud.com/abc")).toBe(
      "https://on.soundcloud.com/abc",
    );
  });

  it("rechaza esquemas, hosts y credenciales no permitidos", () => {
    expect(normalizeSoundcloudUrl("http://soundcloud.com/a/b")).toBe("");
    expect(normalizeSoundcloudUrl("https://evil.test/a/b")).toBe("");
    expect(normalizeSoundcloudUrl("https://user:pass@soundcloud.com/a/b")).toBe("");
    expect(normalizeSoundcloudUrl("https://soundcloud.com/")).toBe("");
    expect(normalizeSoundcloudUrl("javascript:alert(1)")).toBe("");
    expect(normalizeSoundcloudUrl("")).toBe("");
  });

  it("normaliza color y altura con valores seguros", () => {
    expect(normalizeSoundcloudColor("#AABBCC")).toBe("aabbcc");
    expect(normalizeSoundcloudColor("aabbcc")).toBe("aabbcc");
    expect(normalizeSoundcloudColor("#abc")).toBe("");
    expect(normalizeSoundcloudColor("red")).toBe("");
    expect(normalizeSoundcloudHeight(300)).toBe(300);
    expect(normalizeSoundcloudHeight("450")).toBe(450);
    expect(normalizeSoundcloudHeight(999)).toBe(166);
    expect(normalizeSoundcloudHeight(undefined)).toBe(166);
  });

  it("construye el embed solo con URLs válidas", () => {
    expect(soundcloudEmbedUrl("https://evil.test/a")).toBe("");
    const url = soundcloudEmbedUrl("https://soundcloud.com/artist/track", "#aabbcc");
    expect(url).toMatch(/^https:\/\/w\.soundcloud\.com\/player\/\?/);
    expect(url).toContain("url=https%3A%2F%2Fsoundcloud.com%2Fartist%2Ftrack");
    expect(url).toContain("color=aabbcc");
    expect(url).toContain("auto_play=false");
  });
});
