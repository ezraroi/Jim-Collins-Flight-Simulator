export const VARIATION_POLICY_VERSION = "0.5";

/** VP-01 */
export const INDUSTRIES = [
  "food and beverage manufacturing",
  "industrial and other manufacturing",
  "consumer retail and e-commerce",
  "software and internet services",
  "healthcare delivery",
  "life sciences and medical devices",
  "financial services and insurance",
  "professional services",
  "education and training",
  "media and entertainment",
  "energy and utilities",
  "construction and real estate",
  "transportation and logistics",
  "hospitality and travel",
  "telecommunications",
  "agriculture and natural resources",
] as const;

/** VP-01 */
export const ORGANIZATIONAL_FORMS = [
  "family-owned business",
  "founder-led company",
  "venture-backed startup",
  "private-equity-owned company",
  "publicly listed company",
  "subsidiary or division of a larger group",
  "professional partnership",
  "nonprofit",
  "public-sector agency",
  "cooperative or employee-owned",
] as const;

export type Industry = (typeof INDUSTRIES)[number];
export type OrganizationalForm = (typeof ORGANIZATIONAL_FORMS)[number];

/** VP-03 */
export const MINIMUM_STRUCTURAL_DIFFERENCES = 2;

/** Variation Policy §1.3. Written once by a separate model with a clean context (#115). */
export const SIMULATED_CLIENT_NAMES = [
  {
    culture: "West Africa (Nigerian)",
    firstNames: ["Chinedu", "Adaeze", "Tunde", "Ngozi", "Emeka", "Folake", "Kwame", "Ifeoma"],
    familyNames: ["Adeyemi", "Eze", "Balogun", "Nwosu", "Ogunleye", "Mensah", "Abara", "Idowu"],
  },
  {
    culture: "East Asia (Japanese)",
    firstNames: ["Haruto", "Yuki", "Kenji", "Aiko", "Sota", "Mio", "Ryota", "Hana"],
    familyNames: ["Tanaka", "Suzuki", "Watanabe", "Ito", "Nakamura", "Kobayashi", "Yamamoto", "Morita"],
  },
  {
    culture: "South Asia (Indian)",
    firstNames: ["Arjun", "Priya", "Rohan", "Meera", "Vikram", "Anika", "Sanjay", "Lakshmi"],
    familyNames: ["Sharma", "Iyer", "Patel", "Reddy", "Mehta", "Nair", "Kapoor", "Chatterjee"],
  },
  {
    culture: "Latin America (Mexican)",
    firstNames: ["Mateo", "Valeria", "Santiago", "Camila", "Diego", "Renata", "Emiliano", "Sofia"],
    familyNames: ["Hernandez", "Ramirez", "Castillo", "Vargas", "Mendoza", "Ortega", "Salazar", "Navarro"],
  },
  {
    culture: "Nordic (Scandinavian)",
    firstNames: ["Erik", "Astrid", "Lars", "Ingrid", "Magnus", "Freya", "Anders", "Saga"],
    familyNames: ["Andersen", "Nilsen", "Berglund", "Halvorsen", "Sundberg", "Haugen", "Eriksson", "Solberg"],
  },
  {
    culture: "Middle East (Levantine Arabic)",
    firstNames: ["Omar", "Layla", "Karim", "Nour", "Youssef", "Hala", "Tariq", "Samira"],
    familyNames: ["Haddad", "Khoury", "Nasser", "Saleh", "Mansour", "Aziz", "Farah", "Darwish"],
  },
  {
    culture: "Eastern Europe (Polish)",
    firstNames: ["Piotr", "Agnieszka", "Tomasz", "Katarzyna", "Jakub", "Zofia", "Michal", "Ewa"],
    familyNames: ["Kowalski", "Nowak", "Wisniewska", "Dabrowski", "Lewandowska", "Zielinski", "Wojcik", "Krawczyk"],
  },
  {
    culture: "Southern Europe (Italian)",
    firstNames: ["Matteo", "Giulia", "Luca", "Chiara", "Marco", "Elena", "Davide", "Sara"],
    familyNames: ["Rossi", "Ferrari", "Esposito", "Romano", "Colombo", "Ricci", "Bruno", "Greco"],
  },
  {
    culture: "Southeast Asia (Vietnamese)",
    firstNames: ["Minh", "Linh", "Quang", "Thao", "Duc", "Huong", "Hieu", "Trang"],
    familyNames: ["Nguyen", "Tran", "Le", "Pham", "Hoang", "Vo", "Dang", "Bui"],
  },
  {
    culture: "East Africa (Kenyan)",
    firstNames: ["Brian", "Wambui", "Kipchoge", "Njeri", "Otieno", "Achieng", "Mwangi", "Faith"],
    familyNames: ["Kamau", "Odhiambo", "Mutua", "Wanjala", "Kiprop", "Ngugi", "Koech", "Owino"],
  },
] as const;
