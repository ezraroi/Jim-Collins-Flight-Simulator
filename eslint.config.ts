// MVP §11, *The guardrails*
import nextVitals from "eslint-config-next/core-web-vitals";
import playwright from "eslint-plugin-playwright";
import type { Linter } from "eslint";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

// PS-08; MVP §11, *The guardrails*
const CLOCK_AND_IDS = "src/mechanics/clock-and-ids.ts";
const clockAndIdSyntax = [
  {
    selector: "MemberExpression[object.name='Date'][property.name='now']",
    message: `Date.now() is read only in ${CLOCK_AND_IDS} (PS-08).`,
  },
  {
    selector: "NewExpression[callee.name='Date'][arguments.length=0]",
    message: `new Date() is read only in ${CLOCK_AND_IDS} (PS-08).`,
  },
  {
    selector: "CallExpression[callee.name='Date']",
    message: `Date() is read only in ${CLOCK_AND_IDS} (PS-08).`,
  },
  {
    selector: "MemberExpression[object.name='Math'][property.name='random']",
    message: `Math.random() is read only in ${CLOCK_AND_IDS} (PS-08).`,
  },
  {
    selector: "MemberExpression[property.name='randomUUID']",
    message: `randomUUID() is called only in ${CLOCK_AND_IDS} (PS-08).`,
  },
  {
    selector: "ImportSpecifier[imported.name='randomUUID']",
    message: `randomUUID() is called only in ${CLOCK_AND_IDS} (PS-08).`,
  },
];

// MVP §11, *The guardrails*
const mockSyntax = [
  {
    selector:
      "CallExpression[callee.object.name='vi'][callee.property.name=/^(mock|doMock)$/][arguments.0.value=/^(\\.|@\\/)/]",
    message: "vi.mock and vi.doMock reach only outside services, never a module of ours (MVP §11).",
  },
  {
    selector: "CallExpression[callee.object.name='vi'][callee.property.name='spyOn']",
    message: "vi.spyOn is not used: an outside service arrives as a parameter, and a test passes its fake (MVP §11).",
  },
];

// MVP §11, *The guardrails*
const CONFIG = "src/mechanics/config.ts";
const envProperty = [
  { object: "process", property: "env", message: `process.env is read only in ${CONFIG} (MVP §11, L6, L7).` },
];

// MVP §11, *The guardrails*: each database table has one module that writes it
const TABLE_WRITERS = [
  { module: "src/mechanics/pilot-directory.ts", tables: ["pilots", "signInIdentities"] },
  { module: "src/mechanics/flight-record-store.ts", tables: ["flightEvents"] },
  {
    module: "src/mechanics/sign-in/better-auth-sign-in.ts",
    tables: ["betterAuthUser", "betterAuthSession", "betterAuthAccount", "betterAuthVerification"],
  },
];
const tableImports = (except?: string): Linter.RulesRecord => ({
  "no-restricted-imports": [
    "error",
    {
      patterns: TABLE_WRITERS.filter(({ module }) => module !== except).map(({ module, tables }) => ({
        group: ["**/database/schema"],
        importNames: tables,
        message: `This table is written only by ${module} (MVP §11).`,
      })),
    },
  ],
});

// MVP §11, *The guardrails*; interface-words.ts
const WORD_ATTRIBUTE =
  "JSXAttribute[name.name=/^(alt|title|placeholder|label|aria-label|aria-description|aria-placeholder|aria-roledescription|aria-valuetext)$/]";
const wordAttributeSyntax = [
  `${WORD_ATTRIBUTE} > Literal`,
  `${WORD_ATTRIBUTE} > JSXExpressionContainer > Literal`,
  `${WORD_ATTRIBUTE} > JSXExpressionContainer > TemplateLiteral`,
].map((selector) => ({ selector, message: "A word the pilot sees comes from interface-words.ts, by ID (MVP §11)." }));

// MVP §11, *The guardrails*
const jsxA11y = nextVitals.flatMap((c) => Object.entries(c.plugins ?? {})).find(([name]) => name === "jsx-a11y")?.[1];
const jsxA11yRecommended = jsxA11y?.configs?.recommended;
if (jsxA11yRecommended === undefined || Array.isArray(jsxA11yRecommended) || !("rules" in jsxA11yRecommended))
  throw new Error("eslint-config-next no longer registers jsx-a11y with its recommended rules");

export default defineConfig(
  globalIgnores([".next/**", "next-env.d.ts", "test-results/**", "playwright-report/**"]),
  ...nextVitals,
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: "error",
    },
    rules: {
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/no-unused-vars": ["error", { ignoreRestSiblings: true }],
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true, "ts-check": false },
      ],
    },
  },
  {
    files: ["**/*.test-d.ts"],
    rules: {
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": false, "ts-ignore": true, "ts-nocheck": true, "ts-check": false },
      ],
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    ignores: [CONFIG],
    rules: { "no-restricted-properties": ["error", ...envProperty] },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", ...mockSyntax] },
  },
  {
    files: ["**/*.{ts,tsx}"],
    ignores: TABLE_WRITERS.map(({ module }) => module),
    rules: tableImports(),
  },
  ...TABLE_WRITERS.map(({ module }) => ({
    files: [module],
    rules: tableImports(module),
  })),
  {
    files: ["src/mechanics/**/*.ts"],
    rules: { "no-restricted-syntax": ["error", ...clockAndIdSyntax, ...mockSyntax] },
  },
  {
    files: [CLOCK_AND_IDS],
    rules: { "no-restricted-syntax": ["error", ...mockSyntax] },
  },
  {
    files: ["src/app/**/*.tsx", "src/components/**/*.tsx"],
    rules: jsxA11yRecommended.rules,
  },
  {
    files: ["src/app/**/*.tsx"],
    rules: {
      "react/jsx-no-literals": ["error", { noStrings: true, ignoreProps: true }],
      "no-restricted-syntax": ["error", ...wordAttributeSyntax, ...mockSyntax],
    },
  },
  {
    files: ["e2e/**/*.ts"],
    extends: [playwright.configs["flat/recommended"]],
    rules: { "playwright/no-raw-locators": "error" },
  },
);
