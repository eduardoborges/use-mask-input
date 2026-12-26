## 3.14.6

### Patch Changes

- 85bbed4: Fix Backspace deleting more than one character. On `decimal` and `numeric`, `12.34` became `3` instead of `12.3`, and masks given as an array, like `['99-99', '999-999']`, lost a digit when falling back to the shorter pattern. The bug was in the bundled inputmask, which is now patched.
  
  Fix `useHookFormMask(register)` failing to type-check unless the project used the exact react-hook-form version this package was built with. Types now come from your installed react-hook-form, declared as an optional peer dependency. Projects without react-hook-form need `skipLibCheck: true`, as before 3.10.3.
- 885a322: Fix a value typed back after code cleared the field, for example with `setValue('a', '')`, showing in the input but never reaching the form or state. This affected every React helper.
  
  `useHookFormMask` now follows options that change after the first render, like `placeholder`, and runs the latest version of callbacks like `oncomplete`. Before, it kept the options of the first render.
  
  `useHookFormMask` now submits the unmasked value with `removeMaskOnSubmit`.
- 9bd7d6c: Fix `withHookFormMask` and `withTanStackFormMask` scrambling input when the component re-renders while typing, for example with `watch()` or a controlled value: `1234` came out as `4321` on numeric masks, and array masks lost digits. The mask is now kept across re-renders as long as the mask and its options are the same. An inline function in the options still counts as a change, so keep those stable.
  
  Clearing a field that has a default value now reaches the form on the first try with `withHookFormMask`, as it already did with `useHookFormMask`.

## 3.14.5

### Patch Changes

- 238e1cb: Fix `withMask` sharing one callback between fields with the same mask, which made `unmaskedValue()` and `isComplete()` on every field read the last one attached. Each call now returns its own callback, so `withMask(m) !== withMask(m)`. Re-renders don't re-apply an unchanged mask, so the caret stays where it was, now with `options` too.

## 3.14.4

### Patch Changes

- a2764b9: Fix the `date-br` alias reading the middle part of the date as minutes, which let `15/45/2024` pass as a complete date. The alias now uses `dd/MM/yyyy`, so the month can't go past 12, and dates like 31/04/2024 or 29/02/2023 are no longer valid. Typing a single month digit above 1 fills in the leading zero. Year prefill is off, so a two-digit year still counts as incomplete.

## 3.14.3

### Patch Changes

- c244cd8: Mention Inputmask and Next.js in the package description and add more npm keywords.
- c244cd8: Add a migration section for react-input-mask users, a Next.js note and the supported versions to the README.

## 3.14.2

### Patch Changes

- fe22604: Fix the `currency` alias dropping the integer part, so `1234.56` formatted as `$ .56`. The alias no longer sets an empty placeholder, which inputmask cannot handle when the number of decimals is fixed.
- 6b6479d: Expand the README with the mask syntax, number and currency formatting, and the standalone formatters, and point to the documentation site for the full guides.

## 3.14.1

### Patch Changes

- dcca455: Add the `homepage` field to `package.json` so the npm page links to the documentation site.

## 3.14.0

### Minor Changes

- a85e41f: Add `isComplete()` next to `unmaskedValue()` on every hook and `with*` return (React and Vue), plus three standalone helpers: `isValidWithMask(value, mask)` for schema validators, `getUnmaskedValue(element)` for reading the raw value from `event.target`, and `isMaskComplete(element)`.

  `useHookFormMaskAntd` now actually carries `unmaskedValue()` and `isComplete()`; its return type always promised them.

## 3.13.0

### Minor Changes

- afa40c0: Add cep, phone-br, date-br, time, credit-card and plate-br built-in mask aliases.

### Patch Changes

- 0228fcf: Remove Inputmask from the element when a React ref detaches, instead of leaving its listeners and value accessor behind.
- 3fcf9d9: `useMaskInput` now re-applies the mask when the mask or options change instead of keeping whichever one rendered first.

## 3.12.0

### Minor Changes

- 0b5757d: Add Vue 3 support via a new `use-mask-input/vue` entry point.

  Two exports: a `vMaskInput` directive and a `useMaskInput` composable. In `<script setup>` the directive needs no registration and no plugin — Vue resolves `vMaskInput` to `v-mask-input` on its own.

  ```vue
  <script setup>
  import { vMaskInput } from "use-mask-input/vue";
  </script>

  <template>
    <input v-mask-input="'cpf'" />
    <input
      v-model="cpf"
      v-mask-input="{ mask: 'cpf', options: { autoUnmask: true } }"
    />
  </template>
  ```

  `v-model` works with no adapter, and vee-validate 4 needs no integration code at all: with `autoUnmask`, field state and submit values receive the raw value while the input keeps displaying the mask.

  Also: `react` and `react-dom` are now optional peer dependencies, so installing the package in a Vue project no longer warns about missing React. `vue` and `vee-validate` are optional peers. The Vue entry never imports React.

### Patch Changes

- 0b5757d: Vue: binding `null` to `v-mask-input` now removes a mask that is already on the element.

  The binding is reactive, so `v-mask-input="enabled ? 'cpf' : null"` reads as a toggle. Previously switching it off left the previous Inputmask instance attached and the field kept formatting.

## 3.11.1

### Patch Changes

- 20230ee: fix: stop `maxLength` from blocking input on masked fields

  A mask like `999.999.999-99` keeps its literals and placeholder in the input's
  value, so `maxlength` counted characters nobody typed. The browser refused
  keystrokes, and inputmask copied the attribute into a validator that rejects any
  buffer longer than it. Any `maxLength` at or below the masked length rejected
  every keystroke, and larger values silently truncated.

  The attribute is now removed before the mask is applied, but only for masks that
  render characters on their own. Open-ended masks such as `numeric`, `integer`
  and `decimal` render nothing while empty, so their `maxLength` still caps
  exactly what it says it caps and is left untouched.

  Closes #191

- 46fb75d: fix(react-hook-form): fire `onChange` on the first select-all + delete for predefined values

  When a React Hook Form field had a predefined value, the mask was applied before RHF wrote that value onto the element, leaving Inputmask's internal buffer out of sync with the DOM. The first `Ctrl+A` + `Delete` was swallowed and did not trigger `onChange`. The RHF ref now runs before the mask is applied, so Inputmask is seeded with the current value and stays in sync from the start.

## 3.11.0

### Minor Changes

- 8e20241: Expose `formatWithMask` and `unformatWithMask` utility functions for formatting and sanitizing values outside of a mounted element, useful for preparing data for the backend or displaying already-persisted values in the UI.

## 3.10.3

### Patch Changes

- f20a510: Improve TypeScript types around TanStack Form and the masked element.

  - `TanStackFormInputProps` now declares `value`, `onChange`, and `onBlur`
    explicitly, so the inline `onChange: (event) => field.handleChange(event.target.value)`
    handler infers `event` as a `ChangeEvent<HTMLInputElement>` instead of an
    implicit `any` under `noImplicitAny` (fixes #183).
  - Declare the `inputmask` instance property on `HTMLInputElement` and
    `HTMLTextAreaElement` so `unmaskedValue()` reads are fully typed.

- 6b38852: Widen `TanStackFormInputProps.onChange`/`onBlur` to accept `HTMLTextAreaElement` in addition to `HTMLInputElement`.

  `use-mask-input` supports masking `<textarea>` elements, but #184 pinned the TanStack Form `onChange`/`onBlur` event types to `ChangeEvent<HTMLInputElement>`/`FocusEvent<HTMLInputElement>` only. That broke consumers masking a `<textarea>` field who explicitly annotate their handler as `ChangeEvent<HTMLTextAreaElement>`, and mistyped the event for anyone relying on inline (unannotated) handlers rendering a `<textarea>`. The event types are now `ChangeEvent<HTMLInputElement | HTMLTextAreaElement>` / `FocusEvent<HTMLInputElement | HTMLTextAreaElement>`.

## 3.10.2

### Patch Changes

- 639985b: Add npm license metadata to the package manifest.

## 3.10.1

### Patch Changes

- 135a733: Import Inputmask from its ESM source modules instead of the default UMD entrypoint. This keeps the existing APIs and bundled dependency behavior while avoiding the legacy Inputmask build in published artifacts.

  In a Next.js reproduction using `use-mask-input/antd`, the Inputmask client chunk dropped from 125.13 kB to 92.84 kB raw, 36.75 kB to 28.89 kB gzip, and 31.86 kB to 25.91 kB brotli. That is a final reduction of 32.29 kB raw, 7.86 kB gzip, and 5.96 kB brotli for the affected client chunk.

  The modern build no longer includes the legacy UMD/polyfill patterns reported by Lighthouse, including `String.prototype.includes`, `Array.prototype.includes`, `Object.entries =`, `Cannot call a class as a function`, and `inputmask/dist/inputmask.js`.

## 3.10.0

### Minor Changes

- 2885f4b: Expose `unmaskedValue()` on mask hook and helper returns so consumers can read the current unmasked datetime value directly from the API.

## 3.9.0

### Minor Changes

- 99e7a0a: Add TanStack Form integration: `useTanStackFormMask` and `withTanStackFormMask`, with types `TanStackFormInputProps` and `UseTanStackFormMaskReturn`. Documentation and a `tanstack-form-project` demo app were added; examples favor international-friendly masks (phone, email, postal).

## 3.8.0

### Minor Changes

- eacce0f: feat: add Brazilian banking masks (br-bank-account and br-bank-agency)

  Added two new mask aliases for Brazilian banking information:

  - `br-bank-account`: Supports multiple Brazilian bank account formats including Bradesco, Itaú, Banco do Brasil, Caixa Econômica, Nubank, and more
  - `br-bank-agency`: Handles Brazilian bank agency numbers with optional check digits

  These masks automatically adapt to different account number formats used by major Brazilian banks, making it easier to handle banking data in forms.

  Example usage:

  ```tsx
  const accountMask = useMaskInput({ mask: "br-bank-account" });
  const agencyMask = useMaskInput({ mask: "br-bank-agency" });
  ```

### Patch Changes

- a614d93: fix: sync DOM value after react-hook-form `reset()` in `useHookFormMask`

  `reset()` in react-hook-form clears its internal field registry before re-rendering. On the subsequent render it returns a new ref callback that, when called, syncs the DOM to the reset value. Because `useHookFormMask` caches a stable ref, React never calls that new callback — leaving masked inputs stale after `reset()`.

  Fixed by using a `useLayoutEffect` queue that replays the latest RHF ref callback against the stored element after each render. RHF's own guard makes this a no-op on normal re-renders; it only does real work after `reset()` clears the registry.

## 3.7.4

### Patch Changes

- 7f85587: (antd) prevent unnecessary masking function calls by tracking the current masked element reference

## 3.7.3

### Patch Changes

- e606d69: removing unnecessary memoization and improving input handling

## 3.7.2

### Patch Changes

- e1618a5: optimize masking logic in useHookFormMask and related components with memoization
- ea0f089: enhance withMask function to support caching of callbacks based on masks and options

## 3.7.1

### Patch Changes

- 6ba9e71: adjust entrypoint types in use-mask-input package configuration

## 3.7.0

### Minor Changes

- 24b7236: integrate Ant Design support into use-mask-input package with new hooks and configuration options

## 3.6.1

### Patch Changes

- 98e52be: enhance form handling with react-hook-form integration, add new dependencies, and update TypeScript configuration

### Features

- add support to alphanumerial brazilian & update inputmask cnpj ([#145](https://github.com/eduardoborges/use-mask-input/issues/145)) ([64dbc92](https://github.com/eduardoborges/use-mask-input/commit/64dbc9256af8b16461acbacf1c574e43f6cf195a))

## [3.6.0](https://github.com/eduardoborges/use-mask-input/compare/3.5.2...3.6.0) (2026-01-13)

## [3.5.2](https://github.com/eduardoborges/use-mask-input/compare/3.5.1...3.5.2) (2025-09-24)

### Bug Fixes

- add .node-version file and refactor types and withMask function for improved type handling ([9f34a7b](https://github.com/eduardoborges/use-mask-input/commit/9f34a7bb6a1ed721efb04ffe53ea12bbd8102227))

## [3.5.1](https://github.com/eduardoborges/use-mask-input/compare/3.5.0...3.5.1) (2025-09-05)

### Bug Fixes

- update ESLint configuration and dependencies, migrate from Rollup to TSUP for builds ([#130](https://github.com/eduardoborges/use-mask-input/issues/130)) ([396ef79](https://github.com/eduardoborges/use-mask-input/commit/396ef798055cac34df45649a16ee010af6229d5c))

# [3.5.0](https://github.com/eduardoborges/use-mask-input/compare/3.4.2...3.5.0) (2025-07-14)

### Features

- Export types module for better TypeScript support ([#123](https://github.com/eduardoborges/use-mask-input/issues/123)) ([a4ee805](https://github.com/eduardoborges/use-mask-input/commit/a4ee805fa54490a11cd5f686fbf0fdf89f5761f4))

## [3.4.2](https://github.com/eduardoborges/use-mask-input/compare/3.4.1...3.4.2) (2024-11-22)

### Bug Fixes

- mui textfield disappearing ([#95](https://github.com/eduardoborges/use-mask-input/issues/95)) ([fa0caf6](https://github.com/eduardoborges/use-mask-input/commit/fa0caf66fe05f33e5a5aeaf3e92b38352ca46abb))

## [3.4.1](https://github.com/eduardoborges/use-mask-input/compare/3.4.0...3.4.1) (2024-11-22)

### Bug Fixes

- update inputmask to version 5.0.10-beta.11 ([#98](https://github.com/eduardoborges/use-mask-input/issues/98)) ([08a16a5](https://github.com/eduardoborges/use-mask-input/commit/08a16a5c947485729d1a88f15b1d812e68f95cee))
- update packages ([6a4fc39](https://github.com/eduardoborges/use-mask-input/commit/6a4fc3944fb6804a705454ecd513277fe359c621))

# [3.4.0](https://github.com/eduardoborges/use-mask-input/compare/3.3.8...3.4.0) (2024-07-23)

### Features

- update mask type to match the avaliable types. ([#88](https://github.com/eduardoborges/use-mask-input/issues/88)) ([2e17b79](https://github.com/eduardoborges/use-mask-input/commit/2e17b794ec2290dde1a911e632ee0090663602a7))

## [3.3.8](https://github.com/eduardoborges/use-mask-input/compare/3.3.7...3.3.8) (2024-06-18)

### Bug Fixes

- prepare withMask function to React 19 ref breaking changes ([#83](https://github.com/eduardoborges/use-mask-input/issues/83)) ([4756fe8](https://github.com/eduardoborges/use-mask-input/commit/4756fe807e29e6b2dfb54b5dc75c1667769de13f))

## [3.3.7](https://github.com/eduardoborges/use-mask-input/compare/3.3.6...3.3.7) (2023-11-09)

### Bug Fixes

- fix options spread in getMaskOptions function ([e857424](https://github.com/eduardoborges/use-mask-input/commit/e85742442a375f85edfd819475071b29b4bc0af8))

## [3.3.6](https://github.com/eduardoborges/use-mask-input/compare/3.3.5...3.3.6) (2023-10-02)

### Bug Fixes

- update dependencies ([a9b6deb](https://github.com/eduardoborges/use-mask-input/commit/a9b6deb977c0273390c6015f15249b9b2e82d738))

## [3.3.5](https://github.com/eduardoborges/use-mask-input/compare/3.3.4...3.3.5) (2023-08-30)

### Bug Fixes

- **types:** fix mask options with any type ([7b643b1](https://github.com/eduardoborges/use-mask-input/commit/7b643b1e6afc27ad4e49d5b528e31d1ff6427a8b))

## [3.3.4](https://github.com/eduardoborges/use-mask-input/compare/3.3.3...3.3.4) (2023-08-29)

### Bug Fixes

- types and options ([#50](https://github.com/eduardoborges/use-mask-input/issues/50)) ([3bc502e](https://github.com/eduardoborges/use-mask-input/commit/3bc502e770c3aa12c9b248904da57c016c35f6a2))

## [3.3.3](https://github.com/eduardoborges/use-mask-input/compare/3.3.2...3.3.3) (2023-08-14)

### Bug Fixes

- **scripts:** remove unused postinstall script ([4a62989](https://github.com/eduardoborges/use-mask-input/commit/4a6298991d02c16af3dcda3edcb8dae4b8874f8a))

## [3.3.2](https://github.com/eduardoborges/use-mask-input/compare/3.3.1...3.3.2) (2023-08-10)

### Bug Fixes

- **ci:** adjust ci to run on beta ([1aa0978](https://github.com/eduardoborges/use-mask-input/commit/1aa09789bf1fbe0b5a86703c6da186fd3854150f))
- fix Missing type=module in package.json [#44](https://github.com/eduardoborges/use-mask-input/issues/44) ([f193a20](https://github.com/eduardoborges/use-mask-input/commit/f193a2032572a43e3bde4220feffb9976d05bb2c))

## [3.3.2-beta.1](https://github.com/eduardoborges/use-mask-input/compare/3.3.1...3.3.2-beta.1) (2023-08-10)

### Bug Fixes

- fix Missing type=module in package.json [#44](https://github.com/eduardoborges/use-mask-input/issues/44) ([f193a20](https://github.com/eduardoborges/use-mask-input/commit/f193a2032572a43e3bde4220feffb9976d05bb2c))

## [3.3.1](https://github.com/eduardoborges/use-mask-input/compare/3.3.0...3.3.1) (2023-08-03)

### Bug Fixes

- **package.json:** add type module ([34faa1e](https://github.com/eduardoborges/use-mask-input/commit/34faa1e41ab27a5a18530988c4df51da6bacc3f5))

# [3.3.0](https://github.com/eduardoborges/use-mask-input/compare/3.2.0...3.3.0) (2023-06-30)

### Features

- new useHookFormMask API ([#35](https://github.com/eduardoborges/use-mask-input/issues/35)) ([52609eb](https://github.com/eduardoborges/use-mask-input/commit/52609eb57d77f4cd95a8ccbe868f9e4cbcdc2e47))

# [3.2.0](https://github.com/eduardoborges/use-mask-input/compare/3.1.2...3.2.0) (2023-06-14)

### Features

- now works with Next! ([7730de2](https://github.com/eduardoborges/use-mask-input/commit/7730de24237f8df0eede8cf464620b6d1c87c558))

## [3.1.2](https://github.com/eduardoborges/use-mask-input/compare/3.1.1...3.1.2) (2023-05-10)

### Bug Fixes

- add inputmask extension support ([eecc00a](https://github.com/eduardoborges/use-mask-input/commit/eecc00a0601ff5bc340c50886a6ab35174006096))

## [3.1.1](https://github.com/eduardoborges/use-mask-input/compare/3.1.0...3.1.1) (2023-05-10)

### Bug Fixes

- change dependency type ([#13](https://github.com/eduardoborges/use-mask-input/issues/13)) ([1c87dc7](https://github.com/eduardoborges/use-mask-input/commit/1c87dc723540cd51e1dc40f1a162611aa53e9c11))
- downgrade required node to 16 ([#11](https://github.com/eduardoborges/use-mask-input/issues/11)) ([d829d2f](https://github.com/eduardoborges/use-mask-input/commit/d829d2f5c34aa0b30ab6f68d42fbc5a068b53b70))
- regression issue with react hook form and ci ([#31](https://github.com/eduardoborges/use-mask-input/issues/31)) ([bf104b2](https://github.com/eduardoborges/use-mask-input/commit/bf104b2a1ca7ccb0b7a1d573ba07bdfe95dd8949)), closes [#11](https://github.com/eduardoborges/use-mask-input/issues/11) [#13](https://github.com/eduardoborges/use-mask-input/issues/13)

# [3.1.0](https://github.com/eduardoborges/use-mask-input/compare/3.0.6...3.1.0) (2023-05-04)

### Bug Fixes

- refactor code and add compose function to `utils.ts` ([49a7459](https://github.com/eduardoborges/use-mask-input/commit/49a7459c0976443f04426c2cc14d29172fe413ad))
- refactor withHookFormMask to use compose instead of flow. ([85b8bc5](https://github.com/eduardoborges/use-mask-input/commit/85b8bc59b112341ad76b09d7acc167c98d8bd352))
- small refactors, remove lodash dep and add exports suggar ([95286a8](https://github.com/eduardoborges/use-mask-input/commit/95286a87c4ea3c2bf0f25a418413078da9d17c7b))

### Features

- Add React Hook Form to dependencies and install git hooks ([f7496c2](https://github.com/eduardoborges/use-mask-input/commit/f7496c23a429363bc47e03f18c9ce8eb3be41ab0))

## [3.0.6](https://github.com/eduardoborges/use-mask-input/compare/3.0.5...3.0.6) (2023-02-10)

### Bug Fixes

- fix regression for cra exports ([b149d78](https://github.com/eduardoborges/use-mask-input/commit/b149d7822dac99db3f308671a13b8fbbe148010c))

## [3.0.5](https://github.com/eduardoborges/use-mask-input/compare/3.0.4...3.0.5) (2023-02-09)

### Bug Fixes

- fix module resolution ([ab8a464](https://github.com/eduardoborges/use-mask-input/commit/ab8a464a4cb6fe529d1ff3decc56de925efa68fc))

## [3.0.4](https://github.com/eduardoborges/use-mask-input/compare/3.0.3...3.0.4) (2023-02-09)

### Bug Fixes

- fix invalid resolve entry for package fix [#8](https://github.com/eduardoborges/use-mask-input/issues/8) ([91e3fc2](https://github.com/eduardoborges/use-mask-input/commit/91e3fc28b7180bbc6c608dd33eefd92d1c21da78))

## [3.0.3](https://github.com/eduardoborges/use-mask-input/compare/3.0.2...3.0.3) (2023-02-09)

### Bug Fixes

- can access nodeName on component unmount fix [#7](https://github.com/eduardoborges/use-mask-input/issues/7) ([a881272](https://github.com/eduardoborges/use-mask-input/commit/a881272be60b77287d68208472280c52331d82e7))

## [3.0.2](https://github.com/eduardoborges/use-mask-input/compare/3.0.1...3.0.2) (2023-02-06)

### Bug Fixes

- remove unused deps and fix vulnerabilities ([a49c5d5](https://github.com/eduardoborges/use-mask-input/commit/a49c5d55b485553fe9a79c38af900fc4def24774))

## [3.0.1](https://github.com/eduardoborges/use-mask-input/compare/3.0.0...3.0.1) (2023-01-23)

### Bug Fixes

- security fixes ([aad0816](https://github.com/eduardoborges/use-mask-input/commit/aad08168b9349a6199a3bfa0d1340a5f20cae732))

# [3.0.0](https://github.com/eduardoborges/use-mask-input/compare/2.1.0...3.0.0) (2022-10-11)

### Features

- simplify API & add react-final-form support. ([981588d](https://github.com/eduardoborges/use-mask-input/commit/981588d54121e66d550eb5df9fe64b5de01d70c6))

### BREAKING CHANGES

- update api

# [2.1.0](https://github.com/eduardoborges/use-mask-input/compare/2.0.1...2.1.0) (2022-09-27)

### Features

- add react-hook-form 7 integration ([0fd5bfc](https://github.com/eduardoborges/use-mask-input/commit/0fd5bfca4f8a686b9d89eba1f319c055073f51ed))

## [2.0.1](https://github.com/eduardoborges/use-mask-input/compare/2.0.0...2.0.1) (2022-09-27)

### Bug Fixes

- enhance actions time ([6ea226c](https://github.com/eduardoborges/use-mask-input/commit/6ea226cf1e49f46ff476ad7c1619c136a54a1954))

# [2.0.0](https://github.com/eduardoborges/use-mask-input/compare/1.1.0...2.0.0) (2022-09-27)

### Bug Fixes

- Bump version ([4485125](https://github.com/eduardoborges/use-mask-input/commit/44851258e0b9f767be53d77e279b3604578b8aaa))

### BREAKING CHANGES

- update libs to suport new react-hook-form

# [1.1.0](https://github.com/eduardoborges/use-mask-input/compare/1.0.2...1.1.0) (2022-09-27)

### Features

- force release ([61d23d3](https://github.com/eduardoborges/use-mask-input/commit/61d23d3f588abe095ec0a81de8249801c39a31bd))
