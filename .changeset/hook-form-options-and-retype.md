---
'use-mask-input': patch
---

Fix a value typed back after code cleared the field, for example with `setValue('a', '')`, showing in the input but never reaching the form or state. This affected every React helper.

`useHookFormMask` now follows options that change after the first render, like `placeholder`, and runs the latest version of callbacks like `oncomplete`. Before, it kept the options of the first render.

`useHookFormMask` now submits the unmasked value with `removeMaskOnSubmit`.
