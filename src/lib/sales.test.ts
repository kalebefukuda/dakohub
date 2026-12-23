import { describe, expect, it } from "vitest";
import { dayRange, formatDocument, lineTotal, parseDocument, percentOf, sum } from "./sales";

describe("parseDocument", () => {
  // Public test numbers, not real people. The last is the Receita Federal example of a CNPJ with letters.
  it.each(["529.982.247-25", "11.222.333/0001-81", "12.ABC.345/01DE-35"])("accepts %s", (text) =>
    expect(formatDocument(parseDocument(text)!)).toBe(text));
  it.each(["529.982.247-26", "111.111.111-11", "11.222.333/0001-80", "123", ""])("refuses %j", (text) =>
    expect(parseDocument(text)).toBeNull());
});

it("adds money without rounding errors", () => {
  expect(sum([0.1, 0.2, -0.3])).toBe(0);
  expect(lineTotal(1.5, 18.35)).toBe(27.53);
  expect(lineTotal(1.005, 1000)).toBe(1005);
  expect(lineTotal(0.35, 0.3)).toBe(0.11);
  expect(percentOf(22.53, 20)).toBe(4.51);
});

it("starts the day at midnight in Cuiabá", () => {
  expect(dayRange("2026-12-31")).toEqual({ from: "2026-12-31T04:00:00.000Z", to: "2027-01-01T04:00:00.000Z" });
});
