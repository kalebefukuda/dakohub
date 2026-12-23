import {
  ArrowLeftRight, BookOpen, ClipboardCheck, House, Package, Settings, ShoppingCart, UserRound, Wallet, Wrench, type LucideIcon,
} from "lucide-react";
import type { Role } from "./session";

export type NavAccess = { role: Role; canSell: boolean; canReceive: boolean };

const items: { href: string; label: string; icon: LucideIcon; roles: Role[]; needs?: "canSell" | "canReceive" }[] = [
  { href: "/", label: "Início", icon: House, roles: ["owner", "accountant"] },
  { href: "/vender", label: "Vender", icon: ShoppingCart, roles: ["owner", "employee"], needs: "canSell" },
  { href: "/caixa", label: "Caixa", icon: Wallet, roles: ["owner", "employee"], needs: "canReceive" },
  { href: "/pecas", label: "Peças", icon: Package, roles: ["owner", "employee", "accountant"] },
  { href: "/consertos", label: "Consertos", icon: Wrench, roles: ["owner", "employee"] },
  { href: "/livro-caixa", label: "Livro caixa", icon: BookOpen, roles: ["owner", "accountant"] },
  { href: "/livro-caixa", label: "Livro caixa", icon: BookOpen, roles: ["employee"], needs: "canReceive" },
  { href: "/contagem", label: "Contagem", icon: ClipboardCheck, roles: ["owner", "employee"] },
  { href: "/movimentos", label: "Histórico", icon: ArrowLeftRight, roles: ["owner", "employee", "accountant"] },
  { href: "/ajustes", label: "Ajustes", icon: Settings, roles: ["owner"] },
  { href: "/conta", label: "Minha conta", icon: UserRound, roles: ["employee", "accountant"] },
];

export const navItems = (access: NavAccess) =>
  items.filter((item) => item.roles.includes(access.role) && (!item.needs || access[item.needs]));
