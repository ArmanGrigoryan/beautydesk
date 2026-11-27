import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "./dictionaries";
import { alternates, siteUrl } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return {
    title: d.meta.homeTitle,
    description: d.meta.homeDesc,
    alternates: alternates(lang),
    openGraph: { title: d.meta.homeTitle, description: d.meta.homeDesc, url: `/${lang}`, locale: lang },
    twitter: { title: d.meta.homeTitle, description: d.meta.homeDesc },
  };
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);

  // Structured data only states what the demo actually contains. No address, rating or phone is invented.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BeautySalon",
    name: "BeautyDesk Demo Salon",
    description: d.meta.homeDesc,
    url: `${siteUrl}/${lang}`,
    inLanguage: lang,
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "09:00", closes: "18:00" },
    ],
    hasOfferCatalog: { "@type": "OfferCatalog", name: d.treatments.title, url: `${siteUrl}/${lang}/treatments` },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="bg-charcoal text-[#fbf1ee]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#f4b6c9]">{d.home.eyebrow}</p>
            <h1 className="text-4xl font-bold leading-tight md:text-6xl">{d.home.title}</h1>
            <p className="mt-5 max-w-lg text-lg text-[#e8d2dc]">{d.home.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`/${lang}/book`} className="btn !bg-[#f4b6c9] !border-[#f4b6c9] !text-[#1b1613]">
                {d.home.cta}
              </Link>
              <Link href={`/${lang}/treatments`} className="btn btn-ghost !text-[#fbf1ee] !border-[#fbf1ee]">
                {d.home.seeTreatments}
              </Link>
            </div>
          </div>
          <div aria-hidden="true" className="relative mx-auto aspect-[4/5] w-full max-w-sm">
            <svg viewBox="0 0 320 400" className="h-full w-full">
              <rect width="320" height="400" rx="8" fill="#4a2a3e" />
              <g transform="translate(160 190)" fill="#f4b6c9">
                {[0, 60, 120, 180, 240, 300].map((r) => (
                  <ellipse key={r} cx="0" cy="-62" rx="30" ry="62" transform={`rotate(${r})`} opacity=".75" />
                ))}
              </g>
              <circle cx="160" cy="190" r="26" fill="#fbf1ee" />
              <rect x="40" y="350" width="240" height="8" rx="4" fill="#f4b6c9" />
            </svg>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-3" aria-label="Why BeautyDesk">
        {[
          [d.home.why1, d.home.why1d],
          [d.home.why2, d.home.why2d],
          [d.home.why3, d.home.why3d],
        ].map(([t, text]) => (
          <div key={t} className="card">
            <h2 className="text-xl font-bold">{t}</h2>
            <p className="mt-2 text-muted">{text}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2">
        <div className="card">
          <h2 className="text-xl font-bold">{d.home.hoursTitle}</h2>
          <p className="mt-2">{d.home.hours}</p>
          <p>{d.home.closed}</p>
        </div>
        <div className="card">
          <h2 className="text-xl font-bold">{d.home.locationTitle}</h2>
          <p className="mt-2 text-muted">{d.home.location}</p>
        </div>
      </section>
    </>
  );
}
