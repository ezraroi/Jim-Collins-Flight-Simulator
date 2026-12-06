# Research: design systems and chat UI kits for the pilot's screens

Read on 2026-12-06. Every fact below was read on that date unless a line says otherwise.
Primary sources only: each project's GitHub repository (through the GitHub API), its own documentation source, and the npm registry.
No final choice is recommended.

## How the numbers were taken

- **Stars, last push, licence, archived flag:** `https://api.github.com/repos/<owner>/<repo>`.
- **Last release:** `https://api.github.com/repos/<owner>/<repo>/releases`, or the npm `time` field where a repo publishes no GitHub releases.
- **Latest version, publish date, peer dependencies, licence:** `https://registry.npmjs.org/<package>`.
- **Weekly downloads:** `https://api.npmjs.org/downloads/point/last-week/<package>`. The week is 2026-11-29 to 2026-12-05.
- **Caution on downloads.** Some counts are inflated by transitive installs. `radix-ui`, `@radix-ui/react-dialog`, `@base-ui/react` and `@shadcn/react` are pulled in by shadcn/ui and by other kits. A high count there is not a count of teams that chose the package.
- **Current baselines.** `next` latest is 16.5.0 (2026-12-02); its React peer is `^18.2.0 || ^19.0.0` ([npm next](https://registry.npmjs.org/next)). `react` latest is 19.3.1 (2026-10-14) ([npm react](https://registry.npmjs.org/react)). `tailwindcss` latest is 4.3.5 (2026-11-06) ([npm tailwindcss](https://registry.npmjs.org/tailwindcss)).
- **"Works with Next.js 16"** is inferred from each package's React peer range. Few projects state Next.js 16 in their docs. MUI is the one exception I confirmed: `@mui/material-nextjs` exports `./v16-appRouter` and lists `next ^16.0.0` as a peer ([npm @mui/material-nextjs](https://registry.npmjs.org/@mui/material-nextjs)).

## What the screens and laws ask of the front end

These are the tests each option is read against. They come from the brief.

1. **The chat has three voices.** They are the user, the **client** and the **Simulator**. The client and the Simulator must look different. The user must always know who is speaking and when it is their turn.
2. **Replies stream word by word** from the application's own endpoint. No vendor SDK and no gateway sit in between.
3. **An in-progress indicator names no speaker.** While it shows, the user may draft but may not send.
4. **Every screen is rebuilt from the database.** After a reload, the conversation renders from stored messages.
5. **A second, smaller chat sits beside the debrief.** It is the dispute conversation, with an evaluator voice.
6. **The debrief is written prose** with quoted words. It has no badge, colour or score.
7. **Nothing reaches out at run time** beyond the database, the model API and sign-in. Everything ships in the build.
8. **Calm and focused.** Nothing of the machinery reaches the screen.

---

## Layer 1: styling, component libraries, design systems

### shadcn/ui

- **What it is.** A CLI and a registry that copy component source into your project. Its intro says "This is not a component library. It is how you build your component library." ([docs intro](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/(root)/index.mdx)).
- **Base layer.** You pick one of three bases. Base UI has been the default for new projects since 2026-07-02, and Radix is still supported ([changelog 2026-07 Base UI default](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-07-base-ui-default.mdx)). React Aria became a third base on 2026-07-17 ([changelog 2026-07 React Aria](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-07-react-aria.mdx)).
- **Chat components.** Since 2026-06-26 it ships `MessageScroller`, `Message`, `Bubble`, `Attachment` and `Marker` ([changelog 2026-06 chat components](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-06-chat-components.mdx)). They are covered in Layer 2.
- **Typography.** It ships `shadcn/typeset`, one CSS file for HTML and rendered markdown. Its docs say it is "designed for streaming" ([changelog 2026-07 typeset](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-07-typeset.mdx)).
- **Maintenance.** 130,082 stars. The CLI `shadcn` 4.24.1 was released 2026-12-04, and the repo was last pushed 2026-12-06 ([GitHub API](https://api.github.com/repos/shadcn-ui/ui), [releases](https://api.github.com/repos/shadcn-ui/ui/releases)). The CLI had 18.9M downloads a week ([npm downloads](https://api.npmjs.org/downloads/point/last-week/shadcn)). Licence MIT.
- **Next.js and React.** Its Next.js install page starts from the `create-next-app` defaults: Tailwind and the App Router ([install/next](https://ui.shadcn.com/docs/installation/next)). That page names no Next.js version.
- **Accessibility.** It inherits accessibility from the chosen base (Base UI, Radix or React Aria). The chat components state their own ARIA defaults (see Layer 2).
- **Has force.** The code lives in our repo and ships in the build, so the CLI is a development-time tool only. Tailwind-native. It has the widest use of any option here.
- **Goes flat.** We own and maintain the copied code. Upstream fixes only reach the primitive layer (the docs FAQ says so). The default styles are a starting look, not a "calm" design. That is still our work.
- **What we would remove.** Little, because we add only the components we use. The AI Elements patterns (agent traces, tools, plans) do not fit the screens.

### Radix Primitives (`radix-ui`)

- **What it is.** "a low-level UI component library with a focus on accessibility, customization and developer experience" ([README](https://github.com/radix-ui/primitives/blob/main/README.md)). It is unstyled.
- **Maintenance.** 19,812 stars, last pushed 2026-12-06 ([GitHub API](https://api.github.com/repos/radix-ui/primitives)). There are no GitHub releases. On npm, `radix-ui` 1.8.2 was published 2026-12-04, with 30.1M downloads a week ([npm](https://registry.npmjs.org/radix-ui), [downloads](https://api.npmjs.org/downloads/point/last-week/radix-ui)). Licence MIT.
- **React support.** Peer `react ^16.8 … ^19.0`.
- **Has force.** It is mature. It is the second base under shadcn/ui.
- **Goes flat.** It has no chat parts. shadcn/ui now defaults to Base UI instead of Radix (see above).

### Radix Themes (`@radix-ui/themes`)

- **What it is.** A styled component library built on Radix ([README](https://github.com/radix-ui/themes/blob/main/README.md)).
- **Maintenance.** 8,899 stars. The last release was 3.3.0 on 2026-01-31, and the last push was 2026-04-11 ([GitHub API](https://api.github.com/repos/radix-ui/themes), [npm](https://registry.npmjs.org/@radix-ui/themes)). 1.57M downloads a week. Licence MIT.
- **Goes flat.** Its release pace is the slowest in this layer: nothing in the last ten months. It styles through its own theme system, not Tailwind utilities. I did not verify how it co-exists with Tailwind 4. It has no chat parts.

### Base UI (`@base-ui/react`)

- **What it is.** "From the creators of Radix, Floating UI, and Material UI, Base UI is an unstyled UI component library for building accessible user interfaces." ([README](https://github.com/mui/base-ui/blob/master/README.md)).
- **Maintenance.** 11,584 stars. v1.9.0 was released 2026-10-09, roughly monthly since v1.7.0 on 2026-08-04 ([releases](https://api.github.com/repos/mui/base-ui/releases)). 33.2M downloads a week, inflated by transitive installs ([downloads](https://api.npmjs.org/downloads/point/last-week/@base-ui/react)). Licence MIT.
- **React support.** Peer `react ^17 || ^18 || ^19`.
- **Has force.** It is shadcn/ui's default base.
- **Goes flat.** It is unstyled and has no chat parts. Its old package name, `@base-ui-components/react`, stopped at 1.0.0-rc.0 (2025-12-04) ([npm](https://registry.npmjs.org/@base-ui-components/react)). Guides that use that name are stale.

### Headless UI (`@headlessui/react`)

- **What it is.** "A set of completely unstyled, fully accessible UI components for React, designed to integrate beautifully with Tailwind CSS." ([README](https://github.com/tailwindlabs/headlessui/blob/main/packages/@headlessui-react/README.md)).
- **Maintenance.** 28,848 stars. v2.2.10 was released 2026-04-07; the one before it was 2025-09-25. Last push 2026-04-13 ([releases](https://api.github.com/repos/tailwindlabs/headlessui/releases)). 10.4M downloads a week. Licence MIT.
- **React support.** Peer `react ^18 || ^19`.
- **Goes flat.** Its release pace is slow: one release in the last fourteen months. It has no chat parts.

### React Aria Components (`react-aria-components`)

- **What it is.** "Over 50 components with built-in behavior, adaptive interactions, top-tier accessibility, and internationalization out of the box" ([README](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/README.md)). It comes from Adobe.
- **Maintenance.** 16,111 stars. v1.23.0 was released 2026-12-02 ([releases](https://api.github.com/repos/adobe/react-spectrum/releases)). 8.9M downloads a week. Licence Apache-2.0.
- **Tailwind.** A Tailwind 4 plugin, `tailwindcss-react-aria-components` 2.2.0, was published 2026-06-18 ([npm](https://registry.npmjs.org/tailwindcss-react-aria-components)).
- **Has force.** It has the strongest stated accessibility focus here. It is the third base under shadcn/ui, and it sits under HeroUI.
- **Goes flat.** It is unstyled and has no chat parts.

### HeroUI (formerly NextUI, `@heroui/react`)

- **What it is.** Styled components on React Aria and Tailwind CSS v4. The README says it "requires no `<Provider>` wrapper, and works out of the box with React 19 and Next.js" ([README](https://github.com/heroui-inc/heroui/blob/v3/README.md)).
- **Maintenance.** 31,362 stars. v3.2.8 was released 2026-11-22 ([releases](https://api.github.com/repos/heroui-inc/heroui/releases)). 1.15M downloads a week. Licence Apache-2.0.
- **Requirements.** Peers are `react >=19` and `tailwindcss >=4` ([npm](https://registry.npmjs.org/@heroui/react)).
- **Has force.** Styled and accessible, from React Aria. Tailwind 4 native.
- **Goes flat.** It is an npm dependency, not copied code, so restyling happens through its theme layer. It has no chat parts.

### Mantine (`@mantine/core`)

- **What it is.** A large styled library with its own CSS (`./styles.css`, `./styles.layer.css` in its export map) ([npm](https://registry.npmjs.org/@mantine/core)).
- **Maintenance.** 32,073 stars. 9.9.0 was released 2026-12-04 ([releases](https://api.github.com/repos/mantinedev/mantine/releases)). 4.16M downloads a week. Licence MIT.
- **React support.** Peer `react ^19.2.0`.
- **Next.js.** "all Mantine components are client components and cannot be used as server components" ([help: server components](https://github.com/mantinedev/mantine/blob/master/apps/help.mantine.dev/src/pages/q/server-components.mdx)).
- **Tailwind.** Its help page suggests disabling Tailwind's preflight to stop global styles affecting Mantine ([help: third-party styles](https://github.com/mantinedev/mantine/blob/master/apps/help.mantine.dev/src/pages/q/third-party-styles.mdx), last updated 2025-07-12).
- **Goes flat.** It brings a second styling system beside Tailwind. It has no chat parts.

### MUI Material UI (`@mui/material`)

- **What it is.** Material Design components, styled with Emotion by default. Its peers include `@emotion/react` and `@emotion/styled` ([npm](https://registry.npmjs.org/@mui/material)).
- **Maintenance.** 99,460 stars. v9.6.0 was released 2026-11-23, and v10.0.0-alpha.0 on 2026-10-12 ([releases](https://api.github.com/repos/mui/material-ui/releases)). 15.9M downloads a week. Licence MIT.
- **Next.js.** It has an App Router cache provider, `AppRouterCacheProvider`, and a `v16-appRouter` export ([Next.js guide](https://github.com/mui/material-ui/blob/master/docs/data/material/integrations/nextjs/nextjs.md)).
- **Tailwind.** Tailwind 4 needs CSS-layer ordering so that `mui` comes before `utilities` ([Tailwind v4 guide](https://github.com/mui/material-ui/blob/master/docs/data/material/integrations/tailwindcss/tailwindcss-v4.md)).
- **Goes flat.** It has a strong Material look, the opposite of a quiet native chat unless restyled. It adds a CSS-in-JS runtime beside Tailwind. A major version (v10) is in alpha.

### Chakra UI (`@chakra-ui/react`)

- **What it is.** Styled components on Ark UI and Emotion. Its dependencies include `@ark-ui/react` and the `@emotion/*` packages, and `@emotion/react` is a peer ([npm](https://registry.npmjs.org/@chakra-ui/react)).
- **Maintenance.** 40,779 stars. 3.38.0 was released 2026-11-03. 2.43M downloads a week. Licence MIT.
- **Next.js.** It needs a client `Provider` at the root ([Next.js App guide](https://github.com/chakra-ui/chakra-ui/blob/main/apps/www/content/docs/get-started/frameworks/next-app.mdx)).
- **Goes flat.** It brings a second styling system beside Tailwind. It has no chat parts.

### daisyUI

- **What it is.** "The most popular, free and open-source component library for Tailwind CSS" ([README](https://github.com/saadeghi/daisyui/blob/master/README.md)). It is a Tailwind plugin made of CSS classes.
- **Maintenance.** 43,129 stars. v5.8.3 was released 2026-11-26. 1.52M downloads a week. Licence MIT.
- **Chat.** It has a `chat` bubble class family: `chat-start`/`chat-end` placement, `chat-header`, `chat-footer`, and colour variants such as `chat-bubble-primary` and `chat-bubble-secondary` ([chat doc](https://github.com/saadeghi/daisyui/blob/master/packages/docs/src/routes/(routes)/components/chat/+page.md)).
- **Has force.** Tailwind-native, with no JS runtime. It has a ready-made bubble look for two sides.
- **Goes flat.** It ships CSS only, so it gives no behaviour: no focus management, no live region and no scroll handling. Accessibility is on us. It has nothing for streaming or scroll anchoring.

### Typography plugin for the debrief: `@tailwindcss/typography`

- **What it is.** The `prose` classes for long-form HTML. 0.5.20 was published 2026-06-08. Peer `tailwindcss >=3 || >=4`. 26.8M downloads a week. Licence MIT ([npm](https://registry.npmjs.org/@tailwindcss/typography), [GitHub API](https://api.github.com/repos/tailwindlabs/tailwindcss-typography)).
- **Fit.** The debrief is prose with quotes. Either this plugin or shadcn Typeset (above) covers it. Neither adds a score or a badge.

---

## Layer 2: chat UI kits for React

### shadcn/ui chat components (`MessageScroller`, `Message`, `Bubble`, `Marker`) and `@shadcn/react`

- **What it is.** Copy-in chat components in shadcn/ui, released 2026-06-26 ([changelog](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-06-chat-components.mdx)). They come for all three bases (Base UI, Radix, React Aria). The registry has `aria`, `base` and `radix` versions of each ([registry tree](https://api.github.com/repos/shadcn-ui/ui/git/trees/main?recursive=1)). The scroll behaviour lives in the npm package `@shadcn/react`: 0.3.1, published 2026-08-31, peer `react >=19`, 6.9M downloads a week, mostly transitive ([npm](https://registry.npmjs.org/@shadcn/react), [downloads](https://api.npmjs.org/downloads/point/last-week/@shadcn/react)).
- **Own store and own endpoint.** Yes. "`MessageScroller` owns that behavior without owning your messages, AI state, transport, persistence, or model state." (changelog). The source of `message-scroller`, `message`, `bubble` and `marker` imports only React, `@shadcn/react`, `@base-ui/react` helpers, `class-variance-authority` and `cn`. None of them imports `ai` or `@ai-sdk` ([message-scroller.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/message-scroller.tsx), [message.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/message.tsx), [bubble.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/bubble.tsx), [marker.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/marker.tsx)). `@shadcn/react` has no dependencies listed ([package.json](https://github.com/shadcn-ui/ui/blob/main/packages/react/package.json)).
- **Two voices.** Nothing is built in for two voices, but the parts carry them. `Message` has `align` (`start`/`end`) and a `MessageHeader` "for a sender name" ([message doc](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/components/base/message.mdx)). `Bubble` has seven variants: `default`, `secondary`, `muted`, `tinted`, `outline`, `ghost` and `destructive`. Its doc warns: "Pair them with text, alignment, or icons so meaning is not conveyed by color alone." ([bubble doc](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/components/base/bubble.mdx)). So the client and the Simulator could each take a variant plus a header label. That pairing is our design work.
- **Streaming.** `autoScroll` follows the reply "when the reader is at the live edge". Scrolling away releases the view ([message-scroller doc](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/components/base/message-scroller.mdx)).
- **In-progress indicator.** `Marker` is a row of its own, outside any speaker's bubble. With `role="status"` the update is announced ([marker doc](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/components/base/marker.mdx)). That fits "names no speaker". The `shimmer` utility is offered for "Thinking…" text (changelog).
- **Draft but not send.** There is no composer in these chat components. The AI Elements Chat pattern uses `Input Group` ([AI Elements chat](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/ai-elements/base/chat.mdx)). Disabling send while a reply runs is our code.
- **Rebuilt from stored messages.** The docs have "Opening Saved Threads" and `defaultScrollPosition="last-anchor"`, which opens at the last meaningful turn (message-scroller doc). The messages themselves come from our store.
- **Accessibility.** `MessageScrollerViewport` uses `role="region"`, `aria-label="Messages"` and `tabIndex={0}`. `MessageScrollerContent` uses `role="log"` and `aria-relevant="additions"`. `aria-busy` is passed while streaming (message-scroller doc).
- **Second chat beside the debrief.** Not shown in the docs. Each `MessageScrollerProvider` holds its own state, so two scrollers on one page look possible. That is unverified.
- **Has force.** Data-agnostic. Copy-in, Tailwind-native, and the same stack as Layer 1's most common choice. It has the clearest ARIA story of the kits.
- **Goes flat.** It is young: six months old, and `@shadcn/react` is pre-1.0. It has no composer, no state and no stream client, so we write those. The AI Elements patterns on top "show how to render the pattern from AI SDK message parts" ([changelog 2026-10](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-10-ai-elements.mdx)). Those patterns lean on the AI SDK, which is not in our stack. The base components do not.
- **What we would remove.** `Attachment`, reactions and actions in `MessageFooter`. All AI Elements patterns: Trace, Tool, Plan, Reasoning and so on.

### assistant-ui (`@assistant-ui/react`)

- **What it is.** "an open-source TypeScript/React library to build production-grade AI chat experiences fast" ([README](https://github.com/assistant-ui/assistant-ui/blob/main/README.md)). It is a runtime plus primitives. The styled parts come in through its CLI.
- **Maintenance.** 13,555 stars, last pushed 2026-12-06 ([GitHub API](https://api.github.com/repos/assistant-ui/assistant-ui)). `@assistant-ui/react` 0.15.38 was published 2026-11-22, with 3.94M downloads a week ([npm](https://registry.npmjs.org/@assistant-ui/react)). It is still 0.x. Licence MIT. Peer `react ^18 || ^19`.
- **Own store and own endpoint.** Yes, by its docs. Under "Your own backend", `LocalRuntime` takes "A `ChatModelAdapter.run` function" that calls `fetch`. `ExternalStoreRuntime` takes "Your messages and a handler per action" ([pick-a-runtime](https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/content/docs/runtimes/pick-a-runtime.mdx), [local-runtime](https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/content/docs/runtimes/custom/local-runtime.mdx), [external-store](https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/content/docs/runtimes/custom/external-store.mdx)). The README's default install path is `@assistant-ui/ai-sdk` with `ai`, but that path is optional.
- **Outside calls.** `@assistant-ui/react` lists `assistant-cloud` as a hard dependency ([npm](https://registry.npmjs.org/@assistant-ui/react)). It re-exports `AssistantCloud` ([src/index.ts](https://github.com/assistant-ui/assistant-ui/blob/main/packages/react/src/index.ts)). The docs show the cloud reached when a `cloud` option is passed (`useLocalRuntime(MyModelAdapter, { cloud })`, local-runtime doc). **Unverified:** I did not confirm that no call is ever made without that option. The cloud code ships in the bundle either way.
- **Two voices.** Roles are only `user`, `assistant` and `system` ([messages concept](https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/content/docs/concepts/messages.mdx)). The client and the Simulator would both be `assistant`. Two things follow:
  - **Merging.** When the `useExternalMessageConverter` path is used, its `joinStrategy` defaults to `concat-content`, which "merges adjacent assistant messages". A client turn followed by a Simulator turn would then merge into one message unless `joinStrategy: "none"` is set (external-store doc). **Unverified:** whether the plain `useExternalStoreRuntime({ messages, convertMessage })` path also merges.
  - **Speaker data.** The speaker would ride in `metadata.custom`, "a `custom` object for data of your own" (messages concept), or be read back through `useOriginalMessage` ([message-conversion reference](https://github.com/assistant-ui/assistant-ui/blob/main/apps/docs/content/docs/(reference)/api-reference/external-store/message-conversion.mdx)).
- **Streaming.** You set `isRunning` and update one assistant message in place. A `LocalRuntime` generator yields "the full cumulative content on each iteration" (local-runtime doc).
- **In-progress indicator.** `isRunning: true` "shows an optimistic assistant message" (external-store doc, API table). So by default the running indicator is an assistant-role row. Making it name no speaker means rendering that row neutrally in our own message component.
- **Draft but not send.** "By default, sending while the thread is running is disabled." (external-store doc). Whether the text field stays editable while a reply runs is unverified.
- **Rebuilt from stored messages.** With an external store, our fetched messages are the thread (external-store doc). With `LocalRuntime`, a history adapter's `load()` "returns messages" (local-runtime doc).
- **Accessibility.** No accessibility page for the React chat primitives was found in the docs tree. A code search for `aria-live` in `packages/react` returned nothing. That means "not found by search", not "absent". Treat it as unverified.
- **Second chat beside the debrief.** Each `AssistantRuntimeProvider` takes its own runtime, so two threads look possible. That is unverified.
- **Has force.** It is the most complete chat runtime that works with our own endpoint. It handles composer, send-blocking and run state.
- **Goes flat.** It is built around one assistant voice. Branching, editing, regeneration, threads, attachments, speech and tools are all built in, and the screens use none of them. It is pre-1.0 with a fast release pace. A cloud client ships inside it.
- **What we would remove.** Branching, edit and regenerate, the thread list, attachments, suggestions, speech, tool UIs, the cloud, and the AI SDK path.

### AI SDK Elements (`vercel/ai-elements`, `ai-elements` CLI)

- **Status.** The README says: "This project will be deprecated at the end of November 2026 and replaced by AI Elements from shadcn/ui." ([README](https://github.com/vercel/ai-elements/blob/main/README.md)). That date has passed. The shadcn changelog says the same ([changelog 2026-10](https://github.com/shadcn-ui/ui/blob/main/apps/v4/content/docs/changelog/2026-10-ai-elements.mdx)).
- **Prerequisites.** A "Next.js project with AI SDK installed" (README). The AI SDK is not in our stack.
- **Numbers.** 2,544 stars. The last release, 1.9.1, was on 2026-10-14. 170K downloads a week.
- **Licence.** GitHub shows NOASSERTION, but the LICENSE file and npm both say Apache-2.0 ([LICENSE](https://github.com/vercel/ai-elements/blob/main/LICENSE), [npm](https://registry.npmjs.org/ai-elements)).
- **Fit.** It is superseded by the shadcn chat components above.

### chatscope (`@chatscope/chat-ui-kit-react`)

- **What it is.** A general chat UI kit: `MainContainer`, `ChatContainer`, `MessageList`, `Message`, `MessageInput` and `TypingIndicator`. Its styles come from a separate package, `@chatscope/chat-ui-kit-styles` ([README](https://github.com/chatscope/chat-ui-kit-react/blob/master/README.md)).
- **Maintenance.** 1,787 stars. v2.1.1 on 2025-05-15 was the last release and the last commit ([releases](https://api.github.com/repos/chatscope/chat-ui-kit-react/releases)). 77.9K downloads a week. Licence MIT. Peer `react … ^19.0.0`, and it also needs `prop-types` ([npm](https://registry.npmjs.org/@chatscope/chat-ui-kit-react)).
- **Own store and own endpoint.** Yes. It is presentational: messages are props (README). There is no AI or streaming layer.
- **Two voices.** `Message` has `direction: "incoming" | "outgoing"` and a `sender` in its model ([Message.jsx](https://github.com/chatscope/chat-ui-kit-react/blob/master/src/components/Message/Message.jsx)). Two incoming voices would need our own CSS on top.
- **Streaming.** Nothing built in. We would re-render the last message.
- **In-progress indicator.** `TypingIndicator` takes `content`, which defaults to `""` ([TypingIndicator.jsx](https://github.com/chatscope/chat-ui-kit-react/blob/master/src/components/TypingIndicator/TypingIndicator.jsx)). It can name no speaker.
- **Accessibility.** `Message` sets an `aria-label`. No `role` or live region showed up in `MessageList.jsx`. `MessageInput` is a `ContentEditable`, not a `textarea` ([MessageInput.jsx](https://github.com/chatscope/chat-ui-kit-react/blob/master/src/components/MessageInput/MessageInput.jsx)).
- **Goes flat.** It has been quiet for 19 months. Its styling is not Tailwind. The input is contenteditable.

### CopilotKit (`@copilotkit/react-core`, `@copilotkit/react-ui`)

- **What it is.** An agent-UI framework. Its React UI speaks AG-UI to a server-side "Copilot Runtime". The docs call that runtime "the recommended way to use CopilotKit" ([copilot-runtime doc](https://github.com/CopilotKit/CopilotKit/blob/main/showcase/shell-docs/src/content/docs/(shared)/backend/copilot-runtime.mdx)).
- **Maintenance.** 39,157 stars. v1.91.0 was released 2026-12-01. `react-core` has 936K downloads a week. Licence MIT.
- **Own endpoint.** Its endpoint is the Copilot Runtime handler, mounted in our Next.js app. That is not our turn endpoint. **Unverified:** whether its chat UI can run on a plain stream with no runtime.
- **Telemetry.** On by default: "CopilotKit uses metadata-only product telemetry". To opt out, "Set `COPILOTKIT_TELEMETRY_DISABLED=true`" ([telemetry snippet](https://github.com/CopilotKit/CopilotKit/blob/main/showcase/shell-docs/src/content/snippets/shared/telemetry/anonymous.mdx)). It also depends on `@scarf/scarf` ([npm](https://registry.npmjs.org/@copilotkit/react-core)).
- **Dependencies.** `react-core` pulls in `recharts`, `katex`, `lit`, `rxjs`, `@tanstack/react-virtual`, an MCP apps renderer, an A2UI renderer and a web inspector. Its peers include `maplibre-gl` ([npm](https://registry.npmjs.org/@copilotkit/react-core)).
- **Goes flat.** It reaches an outside service at run time unless we opt out, and it is far wider than the screens. Its runtime protocol stands between us and our own endpoint.

### Deep Chat (`deep-chat`, `deep-chat-react`)

- **What it is.** A single chat web component with a React wrapper. Its Next.js example is in the repo ([README](https://github.com/OvidijusParsiunas/deep-chat/blob/main/README.md)).
- **Maintenance.** 3,761 stars. 2.5.1 was released 2026-08-27. `deep-chat-react` has 8.5K downloads a week. Licence MIT. Peer `react >=16.8.0`.
- **Own endpoint.** Yes. `connect` takes a `url` or a `handler(body, signals)` ([connect doc](https://github.com/OvidijusParsiunas/deep-chat/blob/main/website/docs/docs/connect.mdx)).
- **Streaming.** `stream: true` reads server-sent events. `readable` reads a `ReadableStream`. `partialRender` re-renders only the latest paragraph (connect doc).
- **Two voices.** Native. `MessageRole` is `"ai" | "user" | [custom]`, with custom roles such as `"ai-1"`/`"ai-2"`, styled through `messageStyles`, `avatars` and `names` ([messages doc](https://github.com/OvidijusParsiunas/deep-chat/blob/main/website/docs/docs/messages/messages.mdx)). It is the only kit here with more than one non-user voice built in.
- **Rebuilt from stored messages.** `history` holds the messages, or `loadHistory` loads them asynchronously (messages doc).
- **In-progress indicator.** Not checked.
- **Styling.** It renders inside a shadow root: `this.attachShadow({mode: 'open'})` in [deepChat.ts](https://github.com/OvidijusParsiunas/deep-chat/blob/main/component/src/deepChat.ts). So Tailwind classes do not reach inside it. Styling goes through its own style objects.
- **Accessibility.** A code search for `aria-live` found nothing. Unverified.
- **What we would remove.** `browserStorage`, which writes history to local storage. Also `directConnection` (20+ providers called from the browser), speech, camera, microphone and files.
- **Goes flat.** The shadow DOM sits apart from the rest of a Tailwind app. A second state copy in local storage conflicts with "the database is the only state" unless it is left off.

### NLUX (`@nlux/react`)

- **Maintenance.** The last publish was 2.17.1 on 2024-08-15. Peer `react ^18`, `react-dom ^18` only ([npm](https://registry.npmjs.org/@nlux/react)). 8.7K downloads a week.
- **Licence.** "Mozilla Public License Version 2.0 With AI Training And Code Translation Restriction" ([LICENSE](https://github.com/nlkitai/nlux/blob/latest/LICENSE)). This is not plain MPL-2.0.
- **Fit.** Out. The React 19 peer is missing, the package has not been published in 16 months, and the licence is modified.

### LlamaIndex chat-ui (`@llamaindex/chat-ui`)

- **Status.** The repo is archived (`archived: true`) ([GitHub API](https://api.github.com/repos/run-llama/chat-ui)). The last release, 0.6.1, was on 2025-08-28. 4.4K downloads a week.
- **Fit.** Out, because it is archived.

### shadcn-chat (`jakobhoeg/shadcn-chat`)

- **Status.** The README says: "I am no longer actively maintaining this library." ([README](https://github.com/jakobhoeg/shadcn-chat/blob/master/README.md)). The last release, v1.0.1, was on 2025-01-05. It installs through `npx shadcn-chat-cli`; there is no `shadcn-chat` package on npm (registry returns 404, [npm](https://registry.npmjs.org/shadcn-chat)).
- **Fit.** Out, because it is unmaintained.

### prompt-kit

- **What it is.** shadcn-registry components for AI apps, installed with `npx shadcn@latest add prompt-kit/[component]`. It has no npm package ([README](https://github.com/ibelick/prompt-kit/blob/main/README.md)).
- **Numbers.** 3,187 stars. The last commit was 2026-09-28. There are no GitHub releases, and no `prompt-kit` package on npm (registry returns 404, [npm](https://registry.npmjs.org/prompt-kit)). Licence MIT.
- **Not verified.** I did not check its components' data coupling, voices or accessibility. It overlaps with the shadcn chat components.

### react-chat-elements

- **Status.** 12.0.18 was published 2025-03-18. The peer `react-dom` is pinned to exactly `"18.2.0"` ([npm](https://registry.npmjs.org/react-chat-elements)). The last GitHub release, v12.0.8, was in 2023.
- **Fit.** Out. The pinned peer excludes React 19.

### Stream Chat React (`stream-chat-react`)

- **Status.** It needs a Stream API key: "Register … to get an API key for Stream Chat" ([README](https://github.com/GetStream/stream-chat-react/blob/master/README.md)). Its licence is proprietary, a "SOURCE CODE LICENSE AGREEMENT" ([LICENSE](https://github.com/GetStream/stream-chat-react/blob/master/LICENSE)). 15.1.0 was published 2026-12-02.
- **Fit.** Out. It is a vendor service at run time, which breaks the build-only law.

---

## The three findings that most change the decision

1. **Only presentational kits leave our store and our endpoint untouched.** The shadcn chat components, chatscope and daisyUI's bubble classes own no state and no transport. Of the runtime kits, assistant-ui and Deep Chat accept our endpoint, and each brings its own state copy. assistant-ui keeps its runtime state and ships a cloud client. Deep Chat has optional `browserStorage`. CopilotKit expects its own runtime protocol. Stream needs a vendor service.
2. **The second non-user voice splits the field.** Only Deep Chat has more than one non-user role built in. assistant-ui maps both voices to `assistant`, merges adjacent ones by default when its message converter is used (`concat-content`), and shows an assistant-attributed row while running. That works against "an indicator naming no speaker". The shadcn parts (`Bubble` variants, `MessageHeader`, a separate `Marker role="status"`) and chatscope (`TypingIndicator` with empty `content`) let us build two voices and a neutral indicator, but we build them.
3. **The laws and React 19 remove several options outright.** Stream fails the build-only law (vendor API key, proprietary licence). NLUX (React 18 only, modified MPL) and react-chat-elements (`react-dom` pinned to 18.2.0) fail React 19. LlamaIndex chat-ui (archived), shadcn-chat (unmaintained) and AI SDK Elements (deprecated, and needs the AI SDK) are no longer live options. CopilotKit is not removed by a law. It sends telemetry by default, which one variable (`COPILOTKIT_TELEMETRY_DISABLED=true`) turns off. What sets it apart is that its own Copilot Runtime and AG-UI protocol stand between the UI and our endpoint.

## What I could not verify

- Whether assistant-ui makes any network call when no `cloud` option is passed.
- Whether assistant-ui's text field stays editable while a reply runs, and its ARIA for the thread.
- Whether assistant-ui's plain `convertMessage` path merges adjacent assistant messages, as the converter path does by default.
- Whether CopilotKit's chat UI can run with no Copilot Runtime.
- The accessibility and in-progress indicator of Deep Chat, and the accessibility of prompt-kit. I did not check prompt-kit's data coupling at all.
- Whether two independent chats on one page (the dispute chat beside the debrief) work in shadcn `MessageScroller` and in assistant-ui. Both look possible from their provider design; neither doc shows it.
- How Radix Themes co-exists with Tailwind 4.
- An explicit "Next.js 16" statement for every library except MUI. Support is inferred from React peer ranges.

---

## Table 1: styling and component libraries

| Option | Maintained (last release) | Popularity (stars / npm per week) | Licence | Next.js 16 and React | Accessibility | Fit to the screens | What we would remove |
|---|---|---|---|---|---|---|---|
| shadcn/ui | CLI 4.24.1, 2026-12-04 | 130,082 / 18.9M (CLI) | MIT | create-next-app defaults; React 19 through its base | From the chosen base (Base UI, Radix or React Aria) | Copy-in and Tailwind-native; has chat parts and Typeset for the debrief | Unused components; AI Elements patterns |
| Radix Primitives | `radix-ui` 1.8.2, 2026-12-04 | 19,812 / 30.1M (inflated) | MIT | React ^19 in peer range | Its core focus | Unstyled base only; no chat | Nothing (pick parts) |
| Radix Themes | 3.3.0, 2026-01-31 | 8,899 / 1.57M | MIT | React ^19 in peer range | Stated as a goal | Own theme system, not Tailwind; no chat | Its theme layer |
| Base UI | v1.9.0, 2026-10-09 | 11,584 / 33.2M (inflated) | MIT | React ^19 in peer range | Stated purpose | Unstyled; shadcn default base | Nothing (pick parts) |
| Headless UI | v2.2.10, 2026-04-07 | 28,848 / 10.4M | MIT | React ^19 in peer range | "fully accessible" | Unstyled; slow release pace; no chat | Nothing |
| React Aria Components | 1.23.0, 2026-12-02 | 16,111 / 8.9M | Apache-2.0 | React ^19 in peer range | Strongest stated focus | Unstyled; Tailwind 4 plugin | i18n extras we don't need |
| HeroUI v3 | v3.2.8, 2026-11-22 | 31,362 / 1.15M | Apache-2.0 | Needs React >=19 and Tailwind >=4 | From React Aria | Styled, npm dependency; no chat | Its theme defaults |
| Mantine | 9.9.0, 2026-12-04 | 32,073 / 4.16M | MIT | Needs React ^19.2; client components only | Not checked | Second styling system; preflight conflict | Its CSS system |
| MUI Material UI | v9.6.0, 2026-11-23 | 99,460 / 15.9M | MIT | Explicit `v16-appRouter` | Not checked | Material look; Emotion runtime; layer ordering | Emotion, the Material look |
| Chakra UI | 3.38.0, 2026-11-03 | 40,779 / 2.43M | MIT | React >=18; client Provider | From Ark UI (not checked) | Second styling system (Emotion) | Emotion, Provider |
| daisyUI | v5.8.3, 2026-11-26 | 43,129 / 1.52M | MIT | CSS only; no React peer | None given (CSS only) | Tailwind plugin; has chat bubble classes; no behaviour | Unused themes |
| @tailwindcss/typography | 0.5.20, 2026-06-08 | 6,493 / 26.8M | MIT | Tailwind >=3 or >=4 | Not applicable (prose CSS) | Debrief prose | Nothing |

## Table 2: chat UI kits for React

| Option | Maintained (last release) | Popularity (stars / npm per week) | Licence | Next.js 16 and React | Accessibility | Fit to the screens | What we would remove | Own store and own endpoint | Two non-user voices | Streaming | Rebuilt from stored messages |
|---|---|---|---|---|---|---|---|---|---|---|---|
| shadcn chat components + `@shadcn/react` | `@shadcn/react` 0.3.1, 2026-08-31; docs 2026-09-30 | part of shadcn / 6.9M (inflated) | MIT | React >=19 | `role="log"`, labelled region, `aria-busy`, `Marker role="status"` | Strong; we build composer and state | Attachment, reactions, AI Elements patterns | Yes; owns neither | Built from `Bubble` variants + `MessageHeader` | `autoScroll` live-edge follow | Yes; `last-anchor` opening |
| assistant-ui | 0.15.38, 2026-11-22 | 13,555 / 3.94M | MIT | React ^18 or ^19 | Unverified | Strong runtime; one-assistant model | Branching, edit, threads, attachments, tools, cloud, AI SDK path | Yes (LocalRuntime / ExternalStore); ships a cloud client | Both are `assistant`; merged by default on the converter path; speaker via `metadata.custom` | Yes; in-place updates | Yes; from our store or a history adapter |
| AI SDK Elements | 1.9.1, 2026-10-14; deprecated | 2,544 / 170K | Apache-2.0 | Needs AI SDK | Not checked | Superseded | All | Needs AI SDK | Not checked | Through AI SDK | Not checked |
| chatscope | v2.1.1, 2025-05-15 | 1,787 / 77.9K | MIT | React ^19 in peer range | `aria-label` on messages; contenteditable input | Presentational; non-Tailwind styling | Conversation list, sidebars | Yes; presentational | `incoming`/`outgoing` only; CSS for a second | Not built in | Yes (props) |
| CopilotKit | v1.91.0, 2026-12-01 | 39,157 / 936K | MIT | React ^18 or ^19 | Not checked | Far wider than the screens | Almost everything | Needs its Copilot Runtime; unverified without it | Not checked | Through AG-UI | Not checked |
| Deep Chat | 2.5.1, 2026-08-27 | 3,761 / 8.5K | MIT | React >=16.8 | Unverified | Shadow DOM, outside Tailwind | browserStorage, directConnection, speech, files | Yes (`url` or `handler`) | Native custom roles with `names` and styles | SSE, ReadableStream | Yes (`history`, `loadHistory`) |
| NLUX | 2.17.1, 2024-08-15 | 1,387 / 8.7K | MPL-2.0 with AI restriction | React ^18 only | Not checked | Out | Not applicable | Adapters (not checked) | Not checked | Not checked | Not checked |
| LlamaIndex chat-ui | 0.6.1, 2025-08-28; archived | 597 / 4.4K | MIT | React ^18 or ^19 | Not checked | Out (archived) | Not applicable | Not checked | Not checked | Not checked | Not checked |
| shadcn-chat | v1.0.1, 2025-01-05; unmaintained | 1,621 / no npm package (404) | MIT | Not checked | Not checked | Out (unmaintained) | Not applicable | Not checked | Not checked | Not checked | Not checked |
| prompt-kit | no releases; last commit 2026-09-28 | 3,187 / no npm package (404) | MIT | Through shadcn | Not checked | Overlaps the shadcn chat parts | Not checked | Not checked | Not checked | Not checked | Not checked |
| react-chat-elements | 12.0.18, 2025-03-18 | 1,384 / 17K | MIT | `react-dom` pinned to 18.2.0 | Not checked | Out | Not applicable | Presentational | Not checked | Not built in | Props |
| Stream Chat React | 15.1.0, 2026-12-02 | 846 / 377K | Proprietary | React ^17 to ^19 | Not checked | Out (vendor service) | Not applicable | No; needs Stream's API | Not applicable | Through Stream | Through Stream |
