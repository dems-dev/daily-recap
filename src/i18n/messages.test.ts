import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import id from "../../messages/id.json";

const keys = (node: object, prefix = ""): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    value !== null && typeof value === "object" ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`]
  );

describe("messages", () => {
  it("has the same keys in id and en", () => {
    expect(keys(id).sort()).toEqual(keys(en).sort());
  });
});
