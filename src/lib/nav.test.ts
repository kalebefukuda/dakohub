import { expect, test } from "vitest";
import { navItems, navTree, trail } from "./nav";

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

test("the path at the top says where the person is", () => {
  expect(trail("/", owner)).toEqual([{ label: "Início" }]);
  expect(trail("/contas", owner)).toEqual([{ label: "Financeiro" }, { label: "Contas a pagar" }]);
  expect(trail("/contas/abc", owner)).toEqual([{ label: "Financeiro" }, { label: "Contas a pagar", href: "/contas" }, { label: "Conta" }]);
  expect(trail("/compras/nova", owner)).toEqual([{ label: "Compras", href: "/compras" }, { label: "Nova compra" }]);
  expect(trail("/pecas/abc/editar", owner).at(-1)).toEqual({ label: "Editar" });
  expect(trail("/livro-caixa", cashier)).toEqual([{ label: "Livro caixa" }]);
  expect(trail("/vendas/abc", cashier)).toEqual([{ label: "Venda" }]);
});
