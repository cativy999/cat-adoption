// Choices and wording shared by the apply form, the admin list and the coordinator's page.
export const SPECIES = { cats: "Cats", dogs: "Dogs", both: "Cats or dogs" };
export const CAPACITY = [1, 2, 3, 4, 5];
export const HOME = { cats: "Cats", dogs: "Dogs", other: "Other pets", kids: "Kids" };

export const capacityText = (n) => (n >= 5 ? "5+" : String(n));
export const homeText = (home) => (home?.length ? home.map((h) => HOME[h]).filter(Boolean).join(", ") : "No pets or kids");
export const telHref = (phone) => phone.replace(/(?!^\+)\D/g, "");

// Returns { value } ready to save, or { error } to show the person.
export function checkApplication(b) {
  const text = (v) => String(v ?? "").trim();
  const value = {
    name: text(b?.name),
    phone: text(b?.phone),
    city: text(b?.city),
    species: b?.species,
    capacity: Number(b?.capacity),
    home: Object.keys(HOME).filter((h) => Array.isArray(b?.home) && b.home.includes(h)),
  };
  const digits = value.phone.replace(/\D/g, "").length;
  if (!Object.hasOwn(SPECIES, value.species)) return { error: "Pick cats, dogs or either." };
  if (!CAPACITY.includes(value.capacity)) return { error: "Pick how many you have room for." };
  if (!value.city || value.city.length > 60) return { error: "Add the city you live in." };
  if (!value.name || value.name.length > 60) return { error: "Add your name." };
  if (digits < 10 || digits > 15 || value.phone.length > 30) return { error: "That phone number doesn't look right. Include the area code." };
  return { value };
}
