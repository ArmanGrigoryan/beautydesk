"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { loadSlots, submitBooking } from "./actions";

type Dict = {
  step1: string; step2: string; step3: string; step4: string; anyStylist: string; pickDate: string; pickTime: string;
  noSlots: string; loading: string; name: string; email: string; phone: string; submit: string; submitting: string; privacy: string;
  errors: { name: string; email: string; slot: string; past: string; generic: string; choose: string };
  with: string; total: string;
};
type Treatment = { id: string; slug: string; name: string; durationMin: number; requiredSkill: string; price: string };
type Stylist = { id: string; slug: string; name: string; skills: string[] };
type Slots = { stylistId: string; name: string; slots: number[] }[];

const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const today = () => new Date().toISOString().slice(0, 10);

export function BookingForm({ lang, dict, treatments, stylists, initialTreatment, initialStylist }: {
  lang: "en" | "nl" | "fr"; dict: Dict; treatments: Treatment[]; stylists: Stylist[]; initialTreatment?: string; initialStylist?: string;
}) {
  const router = useRouter();
  const [treatmentId, setTreatmentId] = useState(treatments.find((s) => s.slug === initialTreatment)?.id ?? treatments[0]?.id ?? "");
  const [pickedStylistId, setStylistId] = useState(stylists.find((b) => b.slug === initialStylist)?.id ?? "any");
  const [date, setDate] = useState(today());
  const [slots, setSlots] = useState<Slots | null>(null);
  const [choice, setChoice] = useState<{ stylistId: string; startMin: number } | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<keyof Dict["errors"] | null>(null);
  const [pending, start] = useTransition();

  // Only stylists qualified for the chosen treatment are offered.
  const treatment = treatments.find((s) => s.id === treatmentId);
  const qualified = stylists.filter((b) => !treatment || b.skills.includes(treatment.requiredSkill));
  const stylistId = pickedStylistId === "any" || qualified.some((b) => b.id === pickedStylistId) ? pickedStylistId : "any";

  useEffect(() => {
    let cancelled = false;
    // Intentional: reset the list while the new day/stylist/treatment loads.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSlots(null);
    setChoice(null);
    loadSlots(treatmentId, date, stylistId).then((r) => !cancelled && setSlots(r));
    return () => { cancelled = true; };
  }, [treatmentId, date, stylistId]);

  // With "any stylist", show each start time once and assign the first free stylist.
  const times: { startMin: number; stylistId: string }[] = [];
  for (const b of slots ?? []) for (const t of b.slots) if (!times.some((x) => x.startMin === t)) times.push({ startMin: t, stylistId: b.stylistId });
  times.sort((a, b) => a.startMin - b.startMin);
  const chosenStylist = stylists.find((b) => b.id === choice?.stylistId);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!choice) return setError("choose");
    if (name.trim().length < 2) return setError("name");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("email");
    start(async () => {
      const res = await submitBooking({ treatmentId, stylistId: choice.stylistId, date, startMin: choice.startMin, name, email, phone: phone || undefined, locale: lang });
      if (res.ok) router.push(`/${lang}/booking/${res.token}`);
      else {
        setError(res.error);
        if (res.error === "slot") loadSlots(treatmentId, date, stylistId).then(setSlots);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-8">
      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">1. {dict.step1}</legend>
        <div className="mt-2 grid gap-2" role="radiogroup">
          {treatments.map((s) => (
            <label key={s.id} className="flex cursor-pointer items-center gap-3 rounded border border-line bg-white p-3 has-[:checked]:border-charcoal has-[:checked]:ring-2 has-[:checked]:ring-brass">
              <input type="radio" name="treatment" checked={treatmentId === s.id} onChange={() => setTreatmentId(s.id)} className="size-5" />
              <span className="flex-1 font-semibold">{s.name}</span>
              <span className="text-sm text-muted">{s.durationMin} min · {s.price}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">2. {dict.step2}</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2" role="radiogroup">
          {[{ id: "any", name: dict.anyStylist }, ...qualified].map((b) => (
            <label key={b.id} className="flex cursor-pointer items-center gap-3 rounded border border-line bg-white p-3 has-[:checked]:border-charcoal has-[:checked]:ring-2 has-[:checked]:ring-brass">
              <input type="radio" name="stylist" checked={stylistId === b.id} onChange={() => setStylistId(b.id)} className="size-5" />
              <span className="font-semibold">{b.name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">3. {dict.step3}</legend>
        <label className="label mt-2" htmlFor="date">{dict.pickDate}</label>
        <input id="date" type="date" className="field max-w-xs" min={today()} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <p className="label mt-4">{dict.pickTime}</p>
        <div aria-live="polite">
          {slots === null ? (
            <p className="text-muted">{dict.loading}</p>
          ) : times.length === 0 ? (
            <p className="text-muted">{dict.noSlots}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {times.map((t) => (
                <button type="button" key={t.startMin} className="chip" aria-pressed={choice?.startMin === t.startMin} onClick={() => setChoice({ stylistId: t.stylistId, startMin: t.startMin })}>
                  {fmt(t.startMin)}
                </button>
              ))}
            </div>
          )}
        </div>
      </fieldset>

      <fieldset className="card">
        <legend className="px-1 text-lg font-bold">4. {dict.step4}</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="name">{dict.name}</label>
            <input id="name" className="field" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={error === "name"} />
            {error === "name" && <p className="err" role="alert">{dict.errors.name}</p>}
          </div>
          <div>
            <label className="label" htmlFor="email">{dict.email}</label>
            <input id="email" type="email" className="field" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={error === "email"} />
            {error === "email" && <p className="err" role="alert">{dict.errors.email}</p>}
          </div>
          <div>
            <label className="label" htmlFor="phone">{dict.phone}</label>
            <input id="phone" type="tel" className="field" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>
        <p className="mt-3 text-sm text-muted">{dict.privacy}</p>
      </fieldset>

      {treatment && choice && (
        <p className="card font-semibold" aria-live="polite">
          {treatment.name} · {dict.with} {chosenStylist?.name} · {date} {fmt(choice.startMin)} · {dict.total}: {treatment.price}
        </p>
      )}
      {error && !["name", "email"].includes(error) && <p className="err text-base" role="alert">{dict.errors[error]}</p>}
      <button type="submit" className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? dict.submitting : dict.submit}
      </button>
    </form>
  );
}
