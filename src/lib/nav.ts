import {
  ArrowLeftRight, BookOpen, ClipboardCheck, House, Landmark, Package, Receipt, Settings, ShoppingCart, Truck, UserRound, Wallet, Wrench, type LucideIcon,
} from "lucide-react";
import type { Role } from "./session";

export type NavAccess = { role: Role; canSell: boolean; canReceive: boolean };

export const groups = ["Atendimento", "Estoque", "Gestão"] as const;
type Group = (typeof groups)[number];

const items: { href: string; label: string; icon: LucideIcon; roles: Role[]; needs?: "canSell" | "canReceive"; group?: Group }[] = [
  { href: "/", label: "Início", icon: House, roles: ["owner", "accountant"] },
  { href: "/vender", label: "Vender", icon: ShoppingCart, roles: ["owner", "employee"], needs: "canSell", group: "Atendimento" },
  { href: "/caixa", label: "Caixa", icon: Wallet, roles: ["owner", "employee"], needs: "canReceive", group: "Atendimento" },
  { href: "/pecas", label: "Peças", icon: Package, roles: ["owner", "employee", "accountant"], group: "Estoque" },
  { href: "/consertos", label: "Consertos", icon: Wrench, roles: ["owner", "employee"], group: "Atendimento" },
  { href: "/livro-caixa", label: "Livro caixa", icon: BookOpen, roles: ["owner", "accountant"], group: "Gestão" },
  { href: "/livro-caixa", label: "Livro caixa", icon: BookOpen, roles: ["employee"], needs: "canReceive", group: "Gestão" },
  { href: "/compras", label: "Compras", icon: Truck, roles: ["owner"], group: "Gestão" },
  { href: "/contas", label: "Contas a pagar", icon: Receipt, roles: ["owner"], group: "Gestão" },
  { href: "/impostos", label: "Impostos", icon: Landmark, roles: ["owner", "accountant"], group: "Gestão" },
  { href: "/contagem", label: "Contagem", icon: ClipboardCheck, roles: ["owner", "employee"], group: "Estoque" },
  { href: "/movimentos", label: "Histórico", icon: ArrowLeftRight, roles: ["owner", "employee", "accountant"], group: "Estoque" },
  { href: "/ajustes", label: "Ajustes", icon: Settings, roles: ["owner"], group: "Gestão" },
  { href: "/conta", label: "Minha conta", icon: UserRound, roles: ["employee", "accountant"], group: "Gestão" },
];

export const navItems = (access: NavAccess) =>
  items.filter((item) => item.roles.includes(access.role) && (!item.needs || access[item.needs]));
