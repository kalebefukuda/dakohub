import Link from "next/link";
import { Empty, Panel } from "@/components/ui";

/** For an address that does not exist. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4">
      <Panel>
        <Empty title="Esta página não existe" action={<Link className="btn btn-primary" href="/">Voltar ao início</Link>}>Confira o endereço.</Empty>
      </Panel>
    </main>
  );
}
