import {
  ArrowLeftRight, BookOpen, ClipboardCheck, House, Package, Settings, ShoppingCart, UserRound, Wallet, type LucideIcon,
} from "lucide-react";
import type { Role } from "./session";

const items: { href: string; label: string; icon: LucideIcon; roles: Role[] }[] = [
  { href: "/", label: "Início", icon: House, roles: ["owner", "accountant"] },
  { href: "/vender", label: "Vender", icon: ShoppingCart, roles: ["owner", "employee"] },
  { href: "/caixa", label: "Caixa", icon: Wallet, roles: ["owner", "employee"] },
  { href: "/pecas", label: "Peças", icon: Package, roles: ["owner", "employee", "accountant"] },
  { href: "/livro-caixa", label: "Livro caixa", icon: BookOpen, roles: ["owner", "employee", "accountant"] },
  { href: "/contagem", label: "Contagem", icon: ClipboardCheck, roles: ["owner", "employee"] },
  { href: "/movimentos", label: "Histórico", icon: ArrowLeftRight, roles: ["owner", "employee", "accountant"] },
  { href: "/ajustes", label: "Ajustes", icon: Settings, roles: ["owner"] },
  { href: "/conta", label: "Minha conta", icon: UserRound, roles: ["employee", "accountant"] },
];

export const navItems = (role: Role) => items.filter((item) => item.roles.includes(role));
