import { expect, it } from "vitest";
import { searchCopy, type Copy } from "./offline";

const parts: Copy["parts"] = [
  ["a", "00101", "COPO LIQUIDIFICADOR", "EX-200.10", "UN", 48, "Modelos EX210", { 1: 2 }],
  ["b", "00102", "LÂMINA LIQUIDIFICADOR", null, "UN", 22.5, "", {}],
  ["c", "01010", "TAMPA DO COPO", null, "UN", null, "", {}],
];
const find = (query: string) => searchCopy(parts, query).map((p) => p.id);

it("finds by name, accent or not, and by every word", () => {
  expect(find("lamina")).toEqual(["b"]);
  expect(find("copo liq")).toEqual(["a"]);
});
it("finds by store code, maker code and notes", () => {
  expect(find("101")[0]).toBe("a");
  expect(find("ex20010")).toEqual(["a"]);
  expect(find("ex210")).toEqual(["a"]);
});
it("puts names that start with the word first", () => expect(find("copo")).toEqual(["a", "c"]));
it("keeps the stock of each store", () => expect(searchCopy(parts, "00101")[0].stock[1].quantity).toBe(2));
