import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function Dashboard({ params, searchParams }: PageProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const user = await requireUser(lang);
  const d = await getDictionary(lang);
  const t = d.admin.dashboard;

  const mine = user.role === "STYLIST" ? await db.stylist.findUnique({ where: { userId: user.id } }) : null;
  const scope = mine ? { stylistId: mine.id } : {};
  const now = new Date();
  const dayStart = new Date(now.toISOString().slice(0, 10) + "T00:00:00.000Z");
  const dayEnd = new Date(dayStart.getTime() + 86_400_000);
  const weekEnd = new Date(dayStart.getTime() + 7 * 86_400_000);

  const [today, upcoming, all, byTreatment] = await Promise.all([
    db.booking.findMany({ where: { ...scope, status: "CONFIRMED", startsAt: { gte: dayStart, lt: dayEnd } }, include: { treatment: true, customer: true, stylist: true }, orderBy: { startsAt: "asc" } }),
    db.booking.count({ where: { ...scope, status: "CONFIRMED", startsAt: { gte: dayEnd, lt: weekEnd } } }),
    db.booking.groupBy({ by: ["status"], where: scope, _count: true, _sum: { priceCents: true } }),
    db.booking.groupBy({ by: ["treatmentId"], where: { ...scope, status: { not: "CANCELLED" } }, _count: true, orderBy: { _count: { treatmentId: "desc" } }, take: 5 }),
  ]);
  const treatments = await db.treatment.findMany();
  const count = (s: string) => all.find((a) => a.status === s)?._count ?? 0;
  const total = all.reduce((n, a) => n + a._count, 0);
  const revenue = (all.find((a) => a.status === "COMPLETED")?._sum.priceCents ?? 0) + (all.find((a) => a.status === "CONFIRMED")?._sum.priceCents ?? 0);
  const rate = total ? Math.round((count("CANCELLED") / total) * 100) : 0;

  return (
    <div>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      {sp.forbidden && <p className="err mt-2" role="alert">{d.admin.forbidden}</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card"><p className="text-sm text-muted">{t.today}</p><p className="text-3xl font-bold" data-testid="today-count">{today.length}</p></div>
        <div className="card"><p className="text-sm text-muted">{t.upcoming}</p><p className="text-3xl font-bold">{upcoming}</p></div>
        <div className="card"><p className="text-sm text-muted">{t.revenue}</p><p className="text-3xl font-bold">{formatPrice(revenue, lang)}</p></div>
        <div className="card"><p className="text-sm text-muted">{t.cancellations}</p><p className="text-3xl font-bold">{rate}%</p></div>
      </div>

      <h2 className="mt-8 text-xl font-bold">{t.today}</h2>
      {today.length === 0 ? (
        <p className="mt-2 text-muted">{t.none}</p>
      ) : (
        <ul className="mt-2 grid gap-2">
          {today.map((b) => (
            <li key={b.id} className="card flex flex-wrap justify-between gap-2 py-3">
              <span className="font-mono">{b.startsAt.toISOString().slice(11, 16)}</span>
              <span>{b.customer.name}</span>
              <span>{pick(b.treatment, "name", lang)}</span>
              <span className="text-muted">{b.stylist.name}</span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-8 text-xl font-bold">{t.popular}</h2>
      {byTreatment.length === 0 ? (
        <p className="mt-2 text-muted">{t.none}</p>
      ) : (
        <ol className="mt-2 grid gap-2">
          {byTreatment.map((r) => {
            const s = treatments.find((x) => x.id === r.treatmentId);
            return (
              <li key={r.treatmentId} className="card flex justify-between py-3">
                <span>{s ? pick(s, "name", lang) : "?"}</span>
                <strong>{r._count}</strong>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
