import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CustomersAdmin({ params }: PageProps<"/[lang]/admin/customers">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const d = await getDictionary(lang);
  const t = d.admin.customers;
  const customers = await db.customer.findMany({ include: { _count: { select: { bookings: true } } }, orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <div>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      {customers.length === 0 ? (
        <p className="mt-6 text-muted">{t.empty}</p>
      ) : (
        <table className="mt-4 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="py-2">{d.book.name}</th>
              <th scope="col">{d.book.email}</th>
              <th scope="col">{d.book.phone}</th>
              <th scope="col">{t.visits}</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className="border-b border-line">
                <td className="py-2">{c.name}</td>
                <td>{c.email}</td>
                <td>{c.phone ?? "–"}</td>
                <td>{c._count.bookings}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
