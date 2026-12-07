// MVP §11, *The guardrails*
import { defineConfig } from "eslint/config";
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

export default defineConfig(
  {
    files: ["**/*.ts"],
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
    files: ["src/**/*.ts"],
    rules: { "no-restricted-syntax": ["error", ...mockSyntax] },
  },
  {
    files: ["src/mechanics/**/*.ts"],
    rules: { "no-restricted-syntax": ["error", ...clockAndIdSyntax, ...mockSyntax] },
  },
  {
    files: [CLOCK_AND_IDS],
    rules: { "no-restricted-syntax": ["error", ...mockSyntax] },
  },
);
