import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { CancelButton } from "./CancelButton";
import { db } from "@/lib/db";
import { formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

// Private page: never indexed.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function BookingPage({ params }: PageProps<"/[lang]/booking/[token]">) {
  const { lang, token } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const b = await db.booking.findUnique({ where: { token }, include: { treatment: true, stylist: true, customer: true } });
  if (!b) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-3xl font-bold">{d.confirm.notFound}</h1>
      </div>
    );
  }
  const when = new Intl.DateTimeFormat(lang, { dateStyle: "full", timeStyle: "short", timeZone: "UTC" }).format(b.startsAt);
  const cancelled = b.status === "CANCELLED";
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-4xl font-bold">{d.confirm.title}</h1>
      <p className="mt-3 text-lg">{d.confirm.thanks.replace("{name}", b.customer.name.split(" ")[0])}</p>
      <dl className="card mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="font-semibold">{d.book.step1}</dt>
        <dd>{pick(b.treatment, "name", lang)} ({b.treatment.durationMin} min)</dd>
        <dt className="font-semibold">{d.book.step2}</dt>
        <dd>{b.stylist.name}</dd>
        <dt className="font-semibold">{d.book.step3}</dt>
        <dd>{when}</dd>
        <dt className="font-semibold">{d.book.total}</dt>
        <dd>{formatPrice(b.priceCents, lang)}</dd>
        <dt className="font-semibold">Status</dt>
        <dd data-testid="status">{d.confirm.status[b.status]}</dd>
        <dt className="font-semibold">{d.confirm.ref}</dt>
        <dd className="font-mono text-sm">{b.id.slice(-8).toUpperCase()}</dd>
      </dl>
      {cancelled ? (
        <p className="mt-6 font-semibold text-danger">{d.confirm.cancelled}</p>
      ) : b.status === "CONFIRMED" ? (
        <CancelButton token={token} labels={d.confirm} />
      ) : null}
      <p className="mt-6 text-sm text-muted">{d.confirm.keep} <span className="break-all font-mono">/{lang}/booking/{token}</span></p>
      <p className="mt-1 text-sm text-muted">{d.confirm.emailNote}</p>
    </div>
  );
}
