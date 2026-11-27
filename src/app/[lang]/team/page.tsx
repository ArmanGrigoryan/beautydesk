import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { db } from "@/lib/db";
import { alternates, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/team">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return {
    title: d.meta.teamTitle,
    description: d.meta.teamDesc,
    alternates: alternates(lang, "/team"),
    openGraph: { title: d.meta.teamTitle, description: d.meta.teamDesc, url: `/${lang}/team`, locale: lang },
  };
}

export default async function Team({ params }: PageProps<"/[lang]/team">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const stylists = await db.stylist.findMany({ where: { active: true }, orderBy: { name: "asc" } });
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-4xl font-bold">{d.team.title}</h1>
      <ul className="mt-8 grid gap-6 md:grid-cols-3">
        {stylists.map((b) => (
          <li key={b.id} className="card">
            <div aria-hidden="true" className="mb-4 grid aspect-square place-items-center rounded bg-charcoal font-display text-5xl text-[#f4b6c9]">
              {b.name.split(" ").map((p) => p[0]).join("")}
            </div>
            <h2 className="text-xl font-bold">{b.name}</h2>
            <p className="mt-1 text-muted">{pick(b, "bio", lang)}</p>
            <Link href={`/${lang}/book?stylist=${b.slug}`} className="btn mt-4">
              {d.team.book.replace("{name}", b.name.split(" ")[0])}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
