/** variation-policy.md; VP-01 to VP-06 */

export const VARIATION_POLICY_VERSION = "0.3";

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

/**
 * VP-03: how many of the eight structural dimensions a package must differ in
 * from the pilot's last flown package on the same aim. A first guess; no
 * clause fixes a threshold (SC OQ-06).
 */
export const MINIMUM_STRUCTURAL_DIFFERENCES = 2;
