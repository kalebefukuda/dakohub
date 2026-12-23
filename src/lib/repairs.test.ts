import { expect, it } from "vitest";
import { formatPhone, parsePhone } from "./repairs";

it.each([
  ["(65) 99999-0000", "65999990000"],
  ["65 3333-0000", "6533330000"],
  ["+55 65 99999-0000", "65999990000"],
  ["065 99999-0000", "65999990000"],
  // Area code 55 is a real one and must not be taken for the country code.
  ["55 99999-0000", "55999990000"],
])("reads the phone %s", (text, digits) => expect(parsePhone(text)).toBe(digits));

it.each(["99999-0000", "abc", ""])("refuses %j", (text) => expect(parsePhone(text)).toBeNull());

it("shows phones the usual way", () => {
  expect(formatPhone("65999990000")).toBe("(65) 99999-0000");
  expect(formatPhone("6533330000")).toBe("(65) 3333-0000");
});
