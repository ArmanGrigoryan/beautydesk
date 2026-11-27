import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }) });

type T = { slug: string; category: string; requiredSkill: string; durationMin: number; priceCents: number; nameEn: string; nameNl: string; nameFr: string; descEn: string; descNl: string; descFr: string };

const treatments: T[] = [
  { slug: "cut-blow-dry", category: "hair", requiredSkill: "hair", durationMin: 60, priceCents: 5500, nameEn: "Cut & blow-dry", nameNl: "Knippen & föhnen", nameFr: "Coupe & brushing",
    descEn: "Consultation, cut, wash and blow-dry.", descNl: "Adviesgesprek, knippen, wassen en föhnen.", descFr: "Consultation, coupe, shampoing et brushing." },
  { slug: "colour-balayage", category: "hair", requiredSkill: "hair", durationMin: 150, priceCents: 14500, nameEn: "Colour & balayage", nameNl: "Kleuring & balayage", nameFr: "Couleur & balayage",
    descEn: "Colour consultation and hand-painted highlights (demo price).", descNl: "Kleuradvies en handgeschilderde highlights (demoprijs).", descFr: "Conseil couleur et mèches peintes à la main (prix de démo)." },
  { slug: "manicure", category: "nails", requiredSkill: "nails", durationMin: 45, priceCents: 3500, nameEn: "Classic manicure", nameNl: "Klassieke manicure", nameFr: "Manucure classique",
    descEn: "Nail shaping, cuticle care and polish.", descNl: "Nagels vijlen, nagelriemverzorging en lak.", descFr: "Mise en forme, soin des cuticules et vernis." },
  { slug: "gel-polish", category: "nails", requiredSkill: "nails", durationMin: 60, priceCents: 4500, nameEn: "Gel polish", nameNl: "Gellak", nameFr: "Vernis gel",
    descEn: "Long-lasting gel colour with manicure.", descNl: "Langhoudende gellak inclusief manicure.", descFr: "Couleur gel longue tenue avec manucure." },
  { slug: "classic-facial", category: "skin", requiredSkill: "skin", durationMin: 60, priceCents: 6500, nameEn: "Classic facial", nameNl: "Klassieke gezichtsbehandeling", nameFr: "Soin du visage classique",
    descEn: "Cleansing, exfoliation, mask and massage.", descNl: "Reiniging, scrub, masker en massage.", descFr: "Nettoyage, gommage, masque et massage." },
  { slug: "brow-shaping", category: "brows", requiredSkill: "brows", durationMin: 30, priceCents: 2500, nameEn: "Brow shaping", nameNl: "Wenkbrauwen vormen", nameFr: "Restructuration des sourcils",
    descEn: "Shape and tint for defined brows.", descNl: "Vormen en kleuren voor een strakke wenkbrauwlijn.", descFr: "Mise en forme et teinture pour des sourcils définis." },
];

// Skills decide which treatments a stylist is offered for.
const stylists = [
  { slug: "sofie", name: "Sofie Claes", skills: ["hair", "brows"], bioEn: "Hair specialist: cuts, colour and brows (demo profile).", bioNl: "Haarspecialiste: knippen, kleuren en wenkbrauwen (demoprofiel).", bioFr: "Spécialiste capillaire : coupe, couleur et sourcils (profil de démonstration)." },
  { slug: "lena", name: "Lena Vermeer", skills: ["nails", "brows"], bioEn: "Nail artist and brow stylist (demo profile).", bioNl: "Nagelstyliste en wenkbrauwspecialiste (demoprofiel).", bioFr: "Prothésiste ongulaire et spécialiste sourcils (profil de démonstration)." },
  { slug: "noor", name: "Noor Haddad", skills: ["skin"], bioEn: "Skin therapist focused on facials (demo profile).", bioNl: "Huidtherapeute gespecialiseerd in gezichtsbehandelingen (demoprofiel).", bioFr: "Esthéticienne spécialisée dans les soins du visage (profil de démonstration)." },
];

async function main() {
  await db.activityLog.deleteMany();
  await db.booking.deleteMany();
  await db.customer.deleteMany();
  await db.timeOff.deleteMany();
  await db.workingHours.deleteMany();
  await db.stylist.deleteMany();
  await db.treatment.deleteMany();
  await db.user.deleteMany();

  const hash = await bcrypt.hash("demo1234", 10);
  await db.user.create({ data: { email: "owner@beautydesk.demo", name: "Demo Owner", passwordHash: hash, role: "OWNER" } });
  const sofieUser = await db.user.create({ data: { email: "sofie@beautydesk.demo", name: "Sofie Claes", passwordHash: hash, role: "STYLIST" } });

  const tr = [];
  for (const t of treatments) tr.push(await db.treatment.create({ data: t }));
  const st = [];
  for (const s of stylists) {
    const row = await db.stylist.create({ data: { ...s, userId: s.slug === "sofie" ? sofieUser.id : null } });
    st.push(row);
    // Tue-Sat 09:00-18:00, lunch 12:30-13:30; Sofie also Monday 10:00-18:00.
    for (const weekday of [2, 3, 4, 5, 6]) await db.workingHours.create({ data: { stylistId: row.id, weekday, startMin: 540, endMin: 1080, breakStart: 750, breakEnd: 810 } });
    if (s.slug === "sofie") await db.workingHours.create({ data: { stylistId: row.id, weekday: 1, startMin: 600, endMin: 1080, breakStart: 750, breakEnd: 810 } });
  }

  // Demo history so the dashboard is not empty: past completed/cancelled bookings over the last 3 weeks.
  const names = ["Emma Jacobs", "Louise Martin", "Fatima El Amrani", "Anke Willems", "Chloé Lambert", "Julie De Smet", "Sara Peeters", "Nina Maes"];
  const customers = [];
  for (const [i, n] of names.entries()) customers.push(await db.customer.create({ data: { name: n, email: `demo.customer${i + 1}@example.com` } }));
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  let n = 0;
  for (let back = 1; back <= 20; back++) {
    const day = new Date(today.getTime() - back * 86_400_000);
    if (![2, 3, 4, 5, 6].includes(day.getUTCDay())) continue;
    for (const s of st) {
      const options = tr.filter((t) => s.skills.includes(t.requiredSkill));
      const t = options[(n + back) % options.length];
      const startMin = 570 + ((n * 45) % 240);
      const startsAt = new Date(day.getTime() + startMin * 60_000);
      const status = n % 7 === 0 ? "CANCELLED" : n % 11 === 0 ? "NO_SHOW" : "COMPLETED";
      await db.booking.create({ data: {
        token: randomBytes(18).toString("base64url"), treatmentId: t.id, stylistId: s.id, customerId: customers[n % customers.length].id,
        startsAt, endsAt: new Date(startsAt.getTime() + t.durationMin * 60_000), priceCents: t.priceCents, status,
        cancelledAt: status === "CANCELLED" ? startsAt : null,
      } });
      n++;
    }
  }
  console.log(`Seeded: ${tr.length} treatments, ${st.length} stylists, ${n} demo bookings. Logins: owner@beautydesk.demo / sofie@beautydesk.demo, password demo1234`);
}

main().finally(() => db.$disconnect());
