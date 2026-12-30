import { expect, test } from "vitest";
import { navItems, navTree, screens } from "./nav";

const owner = { role: "owner", canSell: true, canReceive: true } as const;
const seller = { role: "employee", canSell: true, canReceive: false } as const;
const cashier = { role: "employee", canSell: false, canReceive: true } as const;
const accountant = { role: "accountant", canSell: false, canReceive: false } as const;
const labels = (access: Parameters<typeof navTree>[0]) => navTree(access).map((e) => e.label);

test("the menu folds the groups and hides what the person cannot use", () => {
  expect(labels(owner)).toEqual(["Início", "Vender", "Caixa", "Estoque", "Consertos", "Clientes", "Compras", "Financeiro", "Ajustes"]);
  expect(labels(seller)).toEqual(["Vender", "Estoque", "Consertos", "Clientes"]);
  expect(labels(cashier)).toEqual(["Caixa", "Estoque", "Consertos", "Clientes", "Livro caixa"]);
  expect(labels(accountant)).toEqual(["Início", "Estoque", "Financeiro"]);
});

test("a phone shows the most used first", () => {
  expect(navItems(owner).slice(0, 4).map((i) => i.label)).toEqual(["Início", "Vender", "Caixa", "Peças"]);
});

test("the top bar shows the screens of the group, or only the current one", () => {
  const shown = (path: string, access: Parameters<typeof screens>[1]) => screens(path, access).map((i) => i.label);
  expect(shown("/pecas", owner)).toEqual(["Peças", "Contagem", "Histórico"]);
  expect(shown("/pecas/abc/editar", owner)).toEqual(["Peças", "Contagem", "Histórico"]);
  expect(shown("/livro-caixa", owner)).toEqual(["Contas a pagar", "Livro caixa", "Impostos"]);
  expect(shown("/livro-caixa", cashier)).toEqual(["Livro caixa"]);
  expect(shown("/", owner)).toEqual(["Início"]);
  expect(shown("/vender", seller)).toEqual(["Vender"]);
  expect(shown("/vendas/abc", cashier)).toEqual(["Venda"]);
  expect(shown("/conta", seller)).toEqual(["Minha conta"]);
});
