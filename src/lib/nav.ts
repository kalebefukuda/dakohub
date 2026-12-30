import {
  ArrowLeftRight, BookOpen, ClipboardCheck, House, Landmark, Package, Percent, Receipt, Settings, ShoppingCart, Truck, UserRound, Users, Wallet, Warehouse, Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "./session";

export type NavAccess = { role: Role; canSell: boolean; canReceive: boolean };

type Group = "Estoque" | "Financeiro";
const groupIcons: Record<Group, LucideIcon> = { Estoque: Warehouse, Financeiro: Landmark };

export type NavItem = {
  href: string; label: string; icon: LucideIcon; roles: Role[]; needs?: "canSell" | "canReceive"; group?: Group;
};
export type NavGroup = { label: Group; icon: LucideIcon; items: NavItem[] };

const staff: Role[] = ["owner", "employee"];
/** Phones show the first four, so what is used all day comes first. */
const items: NavItem[] = [
  { href: "/", label: "Início", icon: House, roles: ["owner", "accountant"] },
  { href: "/vender", label: "Vender", icon: ShoppingCart, roles: staff, needs: "canSell" },
  { href: "/caixa", label: "Caixa", icon: Wallet, roles: staff, needs: "canReceive" },
  { href: "/pecas", label: "Peças", icon: Package, roles: [...staff, "accountant"], group: "Estoque" },
  { href: "/contagem", label: "Contagem", icon: ClipboardCheck, roles: staff, group: "Estoque" },
  { href: "/movimentos", label: "Histórico", icon: ArrowLeftRight, roles: [...staff, "accountant"], group: "Estoque" },
  { href: "/consertos", label: "Consertos", icon: Wrench, roles: staff },
  { href: "/clientes", label: "Clientes", icon: Users, roles: staff },
  { href: "/compras", label: "Compras", icon: Truck, roles: ["owner"] },
  { href: "/contas", label: "Contas a pagar", icon: Receipt, roles: ["owner"], group: "Financeiro" },
  { href: "/livro-caixa", label: "Livro caixa", icon: BookOpen, roles: ["owner", "accountant"], group: "Financeiro" },
  { href: "/livro-caixa", label: "Livro caixa", icon: BookOpen, roles: ["employee"], needs: "canReceive", group: "Financeiro" },
  { href: "/impostos", label: "Impostos", icon: Percent, roles: ["owner", "accountant"], group: "Financeiro" },
  { href: "/ajustes", label: "Ajustes", icon: Settings, roles: ["owner"] },
];

/** On a computer it is at the foot of the menu. */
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

export const isCurrent = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

/** What the top bar shows: every screen of the group the person is in, or only the one they are on. */
export function screens(path: string, access: NavAccess): Pick<NavItem, "href" | "label">[] {
  if (isCurrent(path, "/vendas")) return [{ href: path, label: "Venda" }];
  const groups = [...navTree(access), accountItem].map((entry) => ("items" in entry ? entry.items : [entry]));
  return groups.find((items) => items.some((item) => isCurrent(path, item.href))) ?? [];
}
