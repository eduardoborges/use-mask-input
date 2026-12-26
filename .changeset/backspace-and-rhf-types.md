---
'use-mask-input': patch
---

Fix Backspace deleting more than one character. On `decimal` and `numeric`, `12.34` became `3` instead of `12.3`, and masks given as an array, like `['99-99', '999-999']`, lost a digit when falling back to the shorter pattern. The bug was in the bundled inputmask, which is now patched.

Fix `useHookFormMask(register)` failing to type-check unless the project used the exact react-hook-form version this package was built with. Types now come from your installed react-hook-form, declared as an optional peer dependency. Projects without react-hook-form need `skipLibCheck: true`, as before 3.10.3.
