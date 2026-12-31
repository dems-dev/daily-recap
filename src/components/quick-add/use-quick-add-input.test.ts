import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { execute, invalidate } = vi.hoisted(() => ({ execute: vi.fn(), invalidate: vi.fn() }));

vi.mock("./use-quick-add-actions", () => ({
  useQuickAddActions: () => ({ describe: (q: { kind: string }) => q.kind, execute }),
}));
vi.mock("@/hooks/use-json", () => ({
  useInvalidate: () => invalidate,
  useJson: () => ({ data: { habits: [{ id: "h1", name: "Olahraga", days: {} }] } }),
}));

import { useQuickAddInput } from "./use-quick-add-input";

const onInputChange = vi.fn();
const onSaved = vi.fn();
const onFailed = vi.fn();

/** One render of the real hook. There is no DOM here, so `save` is called straight from that render. */
function renderInput(input: string, today: string | null = "2026-12-30", aiEnabled = false) {
  let result!: ReturnType<typeof useQuickAddInput>;
  function Probe() {
    result = useQuickAddInput({ open: true, input, onInputChange, today, currency: "IDR", aiEnabled, onSaved, onFailed });
    return null;
  }
  renderToString(createElement(Probe));
  return result;
}

beforeEach(() => {
  vi.clearAllMocks();
  execute.mockResolvedValue("ok");
});

describe("useQuickAddInput", () => {
  it.each(["", "   ", "kopi", "-", "-0 kopi", "todo", "tidur 25:00 06:00", "mood entah", "-25rb kopi besok"])(
    "does not save invalid input: %j",
    async (input) => {
      const { save, canSave, preview } = renderInput(input);
      expect(canSave).toBe(false);
      expect(preview).toBeNull();
      await save();
      expect(execute).not.toHaveBeenCalled();
      expect(onSaved).not.toHaveBeenCalled();
      expect(onInputChange).not.toHaveBeenCalled();
    }
  );

  it("cannot save before the user's date is known", async () => {
    const { save, canSave } = renderInput("-25rb kopi", null);
    expect(canSave).toBe(false);
    await save();
    expect(execute).not.toHaveBeenCalled();
  });

  it("only offers to save a habit that exists", () => {
    expect(renderInput("done olahraga").canSave).toBe(true);
    expect(renderInput("done melukis").canSave).toBe(false);
  });

  it("saves once when Save is tapped twice", async () => {
    let finish!: (message: string) => void;
    execute.mockReturnValue(new Promise<string>((resolve) => (finish = resolve)));
    const { save } = renderInput("-25rb kopi");
    const taps = [save(), save()];
    finish("Tercatat");
    await Promise.all(taps);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ kind: "expense", amount: 25000 }));
    expect(onSaved).toHaveBeenCalledExactlyOnceWith("Tercatat");
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it("clears the input after saving, but keeps text typed in the meantime", async () => {
    await renderInput("-25rb kopi").save();
    const update = onInputChange.mock.calls[0][0] as (now: string) => string;
    expect(update("-25rb kopi")).toBe("");
    expect(update("todo beli sayur")).toBe("todo beli sayur");
  });

  it("keeps the input after a failure, and can be retried", async () => {
    execute.mockRejectedValueOnce(new Error("offline"));
    const { save } = renderInput("-25rb kopi");
    await save();
    expect(onFailed).toHaveBeenCalledOnce();
    expect(onInputChange).not.toHaveBeenCalled();
    await save();
    expect(execute).toHaveBeenCalledTimes(2);
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it("offers AI only for text the parser does not know, and only when AI is on", () => {
    expect(renderInput("tadi makan siang", "2026-12-30", true).aiText).toBe("tadi makan siang");
    expect(renderInput("tadi makan siang").aiText).toBeNull();
    expect(renderInput("-25rb kopi", "2026-12-30", true).aiText).toBeNull();
  });
});
