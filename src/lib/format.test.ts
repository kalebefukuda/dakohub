import { describe, expect, it } from "vitest";
import { formatPrice, parseNumber, partName } from "./format";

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

describe("partName", () => {
  it.each([
    ["TERMOSTATO GELADEIRA", "Termostato Geladeira"],
    ["BOMBA DE ÁGUA P/ LAVADORA 220V", "Bomba de Água p/ Lavadora 220V"],
    ["PLACA LG 4,5L NPT", "Placa LG 4,5L NPT"],
    ["PÉ E ARO (GE/DAKO)", "Pé e Aro (GE/Dako)"],
    ["COMPRESSOR 1/4 HP MODELO D", "Compressor 1/4 HP Modelo D"],
    ["COM TRAVA", "Com Trava"],
    ["Peça já escrita assim", "Peça já escrita assim"],
  ])("shows %j as %j", (name, shown) => expect(partName(name)).toBe(shown));
});
