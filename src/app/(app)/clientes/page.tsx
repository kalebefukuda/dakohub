import { CalendarDays, IdCard, Phone, Plus, Trash2, UserRound, Users } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { CustomerFields, startFrom } from "@/components/customer-fields";
import { Dialog } from "@/components/dialog";
import { Pages } from "@/components/list-controls";
import { SearchBox } from "@/components/search-box";
import { Cell, Empty, Initials, Lead, PageHeader, Panel, Row, Sub, Table } from "@/components/ui";
import { findCustomers } from "@/lib/customers";
import { formatDateTime } from "@/lib/format";
import { readSearch } from "@/lib/parts";
import { formatPhone } from "@/lib/repairs";
import { formatDocument } from "@/lib/sales";
import { getSession } from "@/lib/session";
import { deleteCustomer, saveCustomer } from "./actions";

export const metadata: Metadata = { title: "Clientes" };
const SIZE = 50;

export default async function CustomersPage({ searchParams }: PageProps<"/clientes">) {
  const { supabase, profile } = await getSession();
  if (profile.role === "accountant") redirect("/");
  const owner = profile.role === "owner";
  const search = { ...readSearch(await searchParams), filter: "" };
  const rows = await findCustomers(supabase, search.query, SIZE, (search.page - 1) * SIZE);
  if (!rows) throw new Error("The customers did not load.");

  return (
    <>
      <PageHeader
        title="Clientes"
        action={
          <>
            <div className="max-sm:basis-full! max-sm:px-0! sm:w-[280px]"><SearchBox placeholder="Nome, telefone ou CPF" /></div>
            <Dialog className="btn btn-primary" trigger={<><Plus size={18} aria-hidden /> Novo cliente</>} title="Novo cliente" icon={<UserRound size={19} aria-hidden />}>
              <ActionForm action={saveCustomer} submit="Cadastrar cliente"><CustomerFields /></ActionForm>
            </Dialog>
          </>
        }
      />
      <Panel footer={<Pages path="/clientes" search={search} total={rows[0]?.total ?? 0} size={SIZE} />}>
        {rows.length === 0 ? (
          <Empty icon={<Users size={22} strokeWidth={1.8} aria-hidden />} title={search.query ? "Nenhum cliente encontrado" : "Nenhum cliente ainda"}>
            {search.query ? "Tente só uma parte do nome." : "Cadastre aqui ou direto no pedido, na hora da venda."}
          </Empty>
        ) : (
          <Table
            columns={[
              { label: "Cliente" },
              { label: "Telefone", width: "w-44", wide: true, icon: Phone },
              { label: "CPF ou CNPJ", width: "w-52", wide: true, icon: IdCard },
              { label: "Última compra", width: "w-44", wide: "xl", icon: CalendarDays },
              ...(owner ? [{ label: "Apagar", width: "w-14", silent: true }] : []),
            ]}
          >
            {rows.map((customer) => {
              const phone = customer.phone && formatPhone(customer.phone);
              const document = customer.document && formatDocument(customer.document);
              return (
                <Row key={customer.id} link>
                  <Cell>
                    <Lead picture={<Initials name={customer.name} />}>
                      <Dialog
                        trigger={customer.name} label={`Alterar ${customer.name}`} title={customer.name} icon={<UserRound size={19} aria-hidden />}
                        className="block w-full text-left font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
                      >
                        <ActionForm action={saveCustomer} submit="Salvar">
                          <input type="hidden" name="customer" value={customer.id} />
                          <CustomerFields start={startFrom(customer)} />
                        </ActionForm>
                      </Dialog>
                      {(phone || document) && <Sub phone>{[phone, document].filter(Boolean).join(" · ")}</Sub>}
                    </Lead>
                  </Cell>
                  <Cell wide>{phone ?? "—"}</Cell>
                  <Cell wide>{document ?? "—"}</Cell>
                  <Cell wide="xl">{customer.last_purchase_at ? formatDateTime(customer.last_purchase_at) : "—"}</Cell>
                  {owner && (
                    <Cell>
                      <Dialog
                        className="relative mx-auto grid size-10 place-items-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger lg:size-7" label={`Apagar ${customer.name}`}
                        trigger={<Trash2 size={15} strokeWidth={1.8} aria-hidden />} title={`Apagar ${customer.name}?`}
                      >
                        <ActionForm action={deleteCustomer} submit="Sim, apagar" danger>
                          <input type="hidden" name="customer" value={customer.id} />
                          <p>As vendas já feitas continuam guardadas, com o nome que tinham.</p>
                        </ActionForm>
                      </Dialog>
                    </Cell>
                  )}
                </Row>
              );
            })}
          </Table>
        )}
      </Panel>
    </>
  );
}
