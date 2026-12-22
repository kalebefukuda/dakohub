import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { requireOwner } from "@/lib/session";

export const metadata: Metadata = { title: "Ajustes" };

const links = [
  ["/ajustes/usuarios", "Usuários", "Quem entra no sistema, em qual loja e com qual acesso"],
  ["/ajustes/importar", "Importar peças", "Trazer as peças da matriz do sistema antigo"],
  ["/conta", "Minha conta", "Trocar a senha ou sair"],
];

export default async function SettingsPage() {
  await requireOwner();
  return (
    <>
      <PageHeader title="Ajustes" />
      <ul className="card divide-y divide-line overflow-hidden">
        {links.map(([href, label, text]) => (
          <li key={href}>
            <Link href={href} className="flex items-center justify-between gap-4 px-4 py-5 -outline-offset-2 transition-colors hover:bg-canvas md:px-6">
              <span><span className="block font-semibold">{label}</span><span className="text-muted">{text}</span></span>
              <ChevronRight size={20} aria-hidden className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
