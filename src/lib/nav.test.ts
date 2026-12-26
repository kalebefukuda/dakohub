import { expect, test } from "vitest";
import { besides, navItems, navTree } from "./nav";

const owner = { role: "owner", canSell: true, canReceive: true } as const;
const seller = { role: "employee", canSell: true, canReceive: false } as const;
const cashier = { role: "employee", canSell: false, canReceive: true } as const;
const accountant = { role: "accountant", canSell: false, canReceive: false } as const;
const labels = (access: Parameters<typeof navTree>[0]) => navTree(access).map((e) => e.label);

test("the menu folds the groups and hides what the person cannot use", () => {
  expect(labels(owner)).toEqual(["Início", "Vender", "Caixa", "Estoque", "Consertos", "Compras", "Financeiro", "Ajustes"]);
  expect(labels(seller)).toEqual(["Vender", "Estoque", "Consertos"]);
  expect(labels(cashier)).toEqual(["Caixa", "Estoque", "Consertos", "Livro caixa"]);
  expect(labels(accountant)).toEqual(["Início", "Estoque", "Livro caixa"]);
});

test("a phone shows the most used first", () => {
  expect(navItems(owner).slice(0, 4).map((i) => i.label)).toEqual(["Início", "Vender", "Caixa", "Peças"]);
});

test("the screens of a group show up beside each other", () => {
  const beside = (path: string, access: Parameters<typeof besides>[1]) => besides(path, access).map((i) => i.label);
  expect(beside("/pecas", owner)).toEqual(["Peças", "Contagem", "Histórico"]);
  expect(beside("/livro-caixa", owner)).toEqual(["Contas a pagar", "Livro caixa"]);
  expect(beside("/livro-caixa", cashier)).toEqual([]);
  expect(beside("/pecas/abc", owner)).toEqual([]);
  expect(beside("/vender", owner)).toEqual([]);
});
