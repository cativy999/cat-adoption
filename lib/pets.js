// Everyone sees two groups: every cat is under Kittens and every dog under Puppies.
// Ages show on each pet. The database still only stores cat or dog plus the birthday.
export const CATEGORIES = [
  { slug: "kittens", name: "Kittens", img: "/img/kitten.jpg", species: "cat", floater: "heart", tint: "#f5c518", test: (a) => a.species === "cat" },
  { slug: "puppies", name: "Puppies", img: "/img/puppy.jpg", species: "dog", floater: "sun", tint: "#ffb300", test: (a) => a.species === "dog" },
];
// Old links and printed QR codes still work.
export const SLUG_ALIASES = { cats: "kittens", "adult-cats": "kittens", dogs: "puppies" };
export const isYoung = (a) => ageMonths(a) < 12;

// The weekly email only asks cats or dogs. Sign-ups are saved under these four names, as they
// were when kittens and puppies were separate lists, so older sign-ups keep working unchanged.
export const EMAIL_LISTS = [
  { species: "cat", name: "Cats", slugs: ["kittens", "cats"] },
  { species: "dog", name: "Dogs", slugs: ["puppies", "dogs"] },
];
export const emailListsOf = (saved) => EMAIL_LISTS.filter((l) => l.slugs.some((s) => saved.includes(s)));

export const STATUS = { available: "Available", soon: "Available soon", adopted: "Adopted" };

export const CAT_BREEDS = ["Domestic shorthair", "Domestic medium hair", "Domestic longhair", "Siamese", "Siamese mix", "Maine Coon mix", "Ragdoll mix", "Bengal mix", "Russian Blue mix", "Persian mix", "Not sure"];
export const DOG_BREEDS = ["Mixed breed", "Labrador mix", "Chihuahua mix", "Dachshund mix", "Pit bull mix", "German Shepherd mix", "Husky mix", "Beagle mix", "Poodle mix", "Terrier mix", "Not sure"];

export const SWATCH = {
  Black: "#1a1a1a", White: "#ffffff", Gray: "#9a9a9a", Orange: "#e08a3c", Cream: "#efdcbc", Brown: "#7a5234", Tan: "#c9a074", Red: "#a5502a", Chocolate: "#4e3022",
  "Brown tabby": "repeating-linear-gradient(135deg,#7a5234 0 5px,#b88b5c 5px 10px)",
  "Gray tabby": "repeating-linear-gradient(135deg,#6b6b6b 0 5px,#b5b5b5 5px 10px)",
  "Orange tabby": "repeating-linear-gradient(135deg,#c8692a 0 5px,#f0a860 5px 10px)",
  Calico: "conic-gradient(#fff 0 33%,#e08a3c 0 66%,#1a1a1a 0)",
  Tortoiseshell: "conic-gradient(#1a1a1a 0 25%,#b0602c 0 45%,#1a1a1a 0 70%,#e08a3c 0)",
  Tuxedo: "linear-gradient(90deg,#1a1a1a 50%,#fff 50%)",
  "Lynx point": "radial-gradient(circle,#f3ece2 45%,#8a8580 46%)",
  "Seal point": "radial-gradient(circle,#efe4d2 45%,#4a3528 46%)",
  "Blue point": "radial-gradient(circle,#eef0f2 45%,#7d8a99 46%)",
  "Black and tan": "linear-gradient(180deg,#1a1a1a 55%,#b0702c 55%)",
  Brindle: "repeating-linear-gradient(100deg,#3a2a1e 0 4px,#9a6a40 4px 9px)",
  Merle: "radial-gradient(circle at 30% 30%,#333 0 18%,transparent 19%),radial-gradient(circle at 70% 60%,#333 0 14%,transparent 15%),#a7adb5",
};
export const CAT_COLORS = ["Black", "White", "Gray", "Orange", "Cream", "Brown tabby", "Gray tabby", "Orange tabby", "Calico", "Tortoiseshell", "Tuxedo", "Lynx point", "Seal point", "Blue point"];
export const DOG_COLORS = ["Black", "White", "Brown", "Tan", "Cream", "Gray", "Black and tan", "Brindle", "Merle", "Red", "Chocolate", "Tuxedo"];

export function ageMonths(a) {
  if (!a.birthday) return NaN;
  const b = new Date(a.birthday + "T00:00:00");
  const n = new Date();
  return (n.getFullYear() - b.getFullYear()) * 12 + (n.getMonth() - b.getMonth()) - (n.getDate() < b.getDate() ? 1 : 0);
}

export function ageText(a) {
  const m = ageMonths(a);
  if (Number.isNaN(m)) return "Age unknown";
  const pre = a.birthday_approx ? "About " : "";
  if (m < 2) {
    const w = Math.max(1, Math.round((Date.now() - new Date(a.birthday + "T00:00:00")) / 6048e5));
    return `${pre}${w} week${w === 1 ? "" : "s"}`;
  }
  if (m < 24) return `${pre}${m} months`;
  const y = Math.floor(m / 12);
  return `${pre}${y} years`;
}

// Listing cards show a "New" tag for this many days after a pet is posted, unless it's adopted.
export const NEW_DAYS = 14;
export const isNewPost = (a) => a.status !== "adopted" && Date.now() - new Date(a.created_at) < NEW_DAYS * 864e5;

export const sexText = (s) => (s === "female" ? "Female" : s === "male" ? "Male" : "Unknown");
export const ynText = (v) => (v === "yes" ? "Yes" : v === "no" ? "No" : "Not sure");

export function categoryOf(a) {
  return CATEGORIES.find((c) => c.test(a)) || CATEGORIES[0];
}

export function dateShort(d) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function timeAgo(d) {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return dateShort(d);
}

export const PERSONALITY = ["Very sweet", "Cuddle bug", "Playful", "High energy", "Sleepyhead", "Calm & zen", "Big attitude", "Curious", "Chatty", "Shy at first"];
export const MAX_PERSONALITY = 3;
const TINTS = [
  { bg: "#fde8ef", fg: "#8a2948" }, // light pink
  { bg: "#e4f4e7", fg: "#245c33" }, // light green
  { bg: "#fff4d1", fg: "#6b5300" }, // light yellow
];
export const tintFor = (trait) => TINTS[Math.max(0, PERSONALITY.indexOf(trait)) % TINTS.length];

// Adoption fee shown on every pet's page, by species. Change a price or a list here.
export const FEES = {
  dog: {
    title: "All taken care of",
    price: "$600",
    includes: [
      { icon: "syringe", label: "Four sets of shots" },
      { icon: "shield", label: "Rabies" },
      { icon: "pill", label: "Deworming" },
      { icon: "bugOff", label: "Flea treatment" },
      { icon: "chip", label: "Microchip" },
      { icon: "stethoscope", label: "Vet exam" },
    ],
  },
  cat: {
    title: "What's included",
    price: "$175",
    extra: "Adopting two cats? $300 for both.",
    includes: [
      { icon: "syringe", label: "All vaccinations" },
      { icon: "bugOff", label: "Flea removal" },
      { icon: "pill", label: "Deworming" },
      { icon: "scissors", label: "Spay / neuter" },
      { icon: "shield", label: "Rabies" },
      { icon: "chip", label: "Microchip" },
    ],
  },
};

// Where people can meet our animals.
const maps = (q) => ({
  google: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`,
  apple: `https://maps.apple.com/?daddr=${encodeURIComponent(q)}`,
});
export const LOCATIONS = [
  { key: "hawthorne", name: "Hawthorne", day: "Saturday", when: "Saturdays", address: "2760 W 120th St, Hawthorne, CA 90250", ...maps("PetSmart, 2760 W 120th St, Hawthorne, CA 90250") },
  { key: "redondo", name: "Redondo", day: "Sunday", when: "Sundays", address: "4320 Redondo Beach Blvd, Torrance, CA 90504", ...maps("PetSmart, 4320 Redondo Beach Blvd, Torrance, CA 90504") },
  { key: "torrance", name: "Torrance", appointment: true, when: "By appointment", address: "2730 CA-1, Torrance, CA 90505", ...maps("PetSmart, 2730 Pacific Coast Hwy, Torrance, CA 90505") },
];
// Animals saved before locations existed meet at the two weekend spots.
export const DEFAULT_LOCATIONS = ["hawthorne", "redondo"];
export const locationsOf = (a) => {
  const keys = a.locations?.length ? a.locations : DEFAULT_LOCATIONS;
  return LOCATIONS.filter((l) => keys.includes(l.key));
};
export const MEET_HOURS = "11 AM – 4 PM";

// Animals with heart + view counts for listing cards. If the views table
// isn't set up yet, fall back to the plain list so nothing breaks.
export const COUNTS = ", likes(count), stats:animal_stats(views)";
export async function loadAnimals(supabase, cols, build) {
  const r = await build(supabase.from("animals").select(cols + COUNTS));
  if (!r.error) return r.data || [];
  const r2 = await build(supabase.from("animals").select(cols));
  return r2.data || [];
}
