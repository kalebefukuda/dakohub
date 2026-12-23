import {
  ArrowLeftRight, BookOpen, ClipboardCheck, House, Landmark, Package, Percent, Receipt, Settings, ShoppingCart, Truck, UserRound, Wallet, Warehouse, Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "./session";

export type NavAccess = { role: Role; canSell: boolean; canReceive: boolean };

type Group = "Estoque" | "Financeiro";
const groupIcons: Record<Group, LucideIcon> = { Estoque: Warehouse, Financeiro: Landmark };

export type NavItem = {
  href: string; label: string; icon: LucideIcon; roles: Role[]; needs?: "canSell" | "canReceive"; group?: Group;
  /** What the path at the top calls one record, and the screen that creates one. */
  one?: string; add?: string;
};
export type NavGroup = { label: Group; icon: LucideIcon; items: NavItem[] };

const staff: Role[] = ["owner", "employee"];
/** Phones show the first four, so what is used all day comes first. */
const items: NavItem[] = [
  { href: "/", label: "Início", icon: House, roles: ["owner", "accountant"] },
  { href: "/vender", label: "Vender", icon: ShoppingCart, roles: staff, needs: "canSell" },
  { href: "/caixa", label: "Caixa", icon: Wallet, roles: staff, needs: "canReceive", one: "Receber" },
  { href: "/pecas", label: "Peças", icon: Package, roles: [...staff, "accountant"], group: "Estoque", one: "Peça", add: "Nova peça" },
  { href: "/contagem", label: "Contagem", icon: ClipboardCheck, roles: staff, group: "Estoque" },
  { href: "/movimentos", label: "Histórico", icon: ArrowLeftRight, roles: [...staff, "accountant"], group: "Estoque" },
  { href: "/consertos", label: "Consertos", icon: Wrench, roles: staff, one: "Conserto", add: "Novo conserto" },
  { href: "/compras", label: "Compras", icon: Truck, roles: ["owner"], one: "Compra", add: "Nova compra" },
  { href: "/contas", label: "Contas a pagar", icon: Receipt, roles: ["owner"], group: "Financeiro", one: "Conta" },
  { href: "/livro-caixa", label: "Livro caixa", icon: BookOpen, roles: ["owner", "accountant"], group: "Financeiro" },
  { href: "/livro-caixa", label: "Livro caixa", icon: BookOpen, roles: ["employee"], needs: "canReceive", group: "Financeiro" },
  { href: "/impostos", label: "Impostos", icon: Percent, roles: ["owner", "accountant"], group: "Financeiro" },
  { href: "/ajustes", label: "Ajustes", icon: Settings, roles: ["owner"] },
];

/** On a computer it is at the foot of the menu, with the person's name. */
export const accountItem: NavItem = { href: "/conta", label: "Minha conta", icon: UserRound, roles: ["owner", "employee", "accountant"] };

export const navItems = (access: NavAccess) =>
  items.filter((item) => item.roles.includes(access.role) && (!item.needs || access[item.needs]));

/** The same items, with the groups folded. A group of one is just the item. */
export function navTree(access: NavAccess): (NavItem | NavGroup)[] {
  const visible = navItems(access);
  return visible.flatMap((item, index): (NavItem | NavGroup)[] => {
    const inGroup = visible.filter((i) => i.group && i.group === item.group);
    if (inGroup.length < 2) return [item];
    if (visible.findIndex((i) => i.group === item.group) !== index) return [];
    return [{ label: item.group!, icon: groupIcons[item.group!], items: inGroup }];
  });
}

const inside = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
export const isCurrent = inside;

const screens: Record<string, string> = { usuarios: "Usuários", importar: "Importar peças", editar: "Editar", orcamento: "Orçamento" };

/** Where the person is, such as Financeiro › Contas a pagar › Conta. Only what comes before the last one is a link. */
export function trail(path: string, access: NavAccess): { label: string; href?: string }[] {
  if (inside(path, "/vendas")) return [{ label: "Venda" }];
  if (path === "/mais") return [{ label: "Mais" }];
  const item = [...navItems(access), accountItem].find((i) => inside(path, i.href));
  if (!item) return [];
  const tree = navTree(access).find((entry) => "items" in entry && entry.items.includes(item));
  const rest = path.split("/").slice(2);
  const last = rest.length ? screens[rest.at(-1)!] ?? (/^nov[ao]$/.test(rest[0]) ? item.add : item.one) : undefined;
  return [
    ...(tree ? [{ label: tree.label }] : []),
    last ? { label: item.label, href: item.href } : { label: item.label },
    ...(last ? [{ label: last }] : []),
  ];
}
