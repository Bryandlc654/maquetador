import { describe, expect, it } from "vitest";
import {
  confirmDialog,
  finishDialog,
  getActiveDialog,
  promptDialog,
} from "../../src/utils/dialogs";

describe("dialogs store", () => {
  it("resuelve y limpia el activo", async () => {
    const promise = confirmDialog({ title: "T" });
    expect(getActiveDialog()?.title).toBe("T");
    finishDialog(false);
    await expect(promise).resolves.toBe(false);
    expect(getActiveDialog()).toBeNull();
  });
  it("prompt devuelve cadena", async () => {
    const promise = promptDialog({ title: "P", required: true });
    finishDialog("hola");
    await expect(promise).resolves.toBe("hola");
  });
});
