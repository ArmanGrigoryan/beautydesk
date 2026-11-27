import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { setBookingStatus } from "../actions";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

const STATUSES = ["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const;

export default async function Bookings({ params, searchParams }: PageProps<"/[lang]/admin/bookings">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const user = await requireUser(lang);
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim() ?? "";
  const status = (Array.isArray(sp.status) ? sp.status[0] : sp.status) ?? "";
  const d = await getDictionary(lang);
  const t = d.admin.bookings;

  const mine = user.role === "STYLIST" ? await db.stylist.findUnique({ where: { userId: user.id } }) : null;
  const rows = await db.booking.findMany({
    where: {
      ...(mine ? { stylistId: mine.id } : {}),
      ...(STATUSES.includes(status as never) ? { status: status as (typeof STATUSES)[number] } : {}),
      ...(q ? { customer: { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } } : {}),
    },
    include: { treatment: true, stylist: true, customer: true },
    orderBy: { startsAt: "desc" },
    take: 100,
  });

  return (
    <div>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      <form className="mt-4 flex flex-wrap gap-3" role="search">
        <input name="q" defaultValue={q} placeholder={t.search} aria-label={t.search} className="field max-w-xs" />
        <select name="status" defaultValue={status} aria-label={t.status} className="field max-w-[200px]">
          <option value="">{t.all}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{d.confirm.status[s]}</option>
          ))}
        </select>
        <button className="btn">OK</button>
      </form>

      {rows.length === 0 ? (
        <p className="mt-6 text-muted">{t.empty}</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                {[t.when, t.customer, t.treatment, t.stylist, t.status, t.actions].map((h) => (
                  <th key={h} scope="col" className="py-2 pr-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id} className="border-b border-line align-top">
                  <td className="py-2 pr-3 font-mono">{b.startsAt.toISOString().slice(0, 10)} {b.startsAt.toISOString().slice(11, 16)}</td>
                  <td className="py-2 pr-3">{b.customer.name}<br /><span className="text-muted">{b.customer.email}</span></td>
                  <td className="py-2 pr-3">{pick(b.treatment, "name", lang)}<br /><span className="text-muted">{formatPrice(b.priceCents, lang)}</span></td>
                  <td className="py-2 pr-3">{b.stylist.name}</td>
                  <td className="py-2 pr-3">{d.confirm.status[b.status]}</td>
                  <td className="py-2">
                    {b.status === "CONFIRMED" && (
                      <div className="flex flex-wrap gap-1">
                        <form action={setBookingStatus.bind(null, lang, b.id, "COMPLETED")}><button className="btn btn-ghost !min-h-[36px] !px-2">{t.complete}</button></form>
                        <form action={setBookingStatus.bind(null, lang, b.id, "NO_SHOW")}><button className="btn btn-ghost !min-h-[36px] !px-2">{t.noShow}</button></form>
                        <form action={setBookingStatus.bind(null, lang, b.id, "CANCELLED")}><button className="btn btn-danger !min-h-[36px] !px-2">{t.cancel}</button></form>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
