import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { saveTreatment } from "../actions";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function TreatmentsAdmin({ params }: PageProps<"/[lang]/admin/treatments">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const d = await getDictionary(lang);
  const t = d.admin.treatments;
  const treatments = await db.treatment.findMany({ orderBy: { priceCents: "asc" } });
  return (
    <div>
      <h1 className="text-3xl font-bold">{t.title}</h1>
      <ul className="mt-6 grid gap-4">
        {treatments.map((s) => (
          <li key={s.id} className="card">
            <form action={saveTreatment.bind(null, lang)} className="grid items-end gap-4 sm:grid-cols-[1fr_120px_120px_auto_auto]">
              <input type="hidden" name="id" value={s.id} />
              <div>
                <p className="label">{t.name}</p>
                <p className="py-2">{pick(s, "name", lang)}</p>
              </div>
              <div>
                <label className="label" htmlFor={`dur-${s.id}`}>{t.duration}</label>
                <input id={`dur-${s.id}`} name="durationMin" type="number" min={5} max={480} defaultValue={s.durationMin} className="field" />
              </div>
              <div>
                <label className="label" htmlFor={`price-${s.id}`}>{t.price}</label>
                <input id={`price-${s.id}`} name="priceEur" type="number" min={0} step="0.01" defaultValue={(s.priceCents / 100).toFixed(2)} className="field" />
              </div>
              <label className="flex min-h-[44px] items-center gap-2">
                <input type="checkbox" name="active" defaultChecked={s.active} className="size-5" /> {t.active}
              </label>
              <button className="btn">{t.save}</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
