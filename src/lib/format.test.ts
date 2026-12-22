import { describe, expect, it } from "vitest";
import { formatPrice, parseNumber } from "./format";

describe("parseNumber", () => {
  it.each([
    ["12", 12], ["12,5", 12.5], ["12.5", 12.5], ["1.234,56", 1234.56], ["1.234", 1234],
    ["R$ 25,90", 25.9], ["-3", -3], ["", null], ["abc", null], ["1,2,3", null],
  ])("reads %j as %j", (text, value) => expect(parseNumber(text)).toBe(value));
});

it("shows placeholder prices from the old system as missing", () => {
  expect(formatPrice(0.01)).toBe("Sem preço");
  expect(formatPrice(null)).toBe("Sem preço");
});
