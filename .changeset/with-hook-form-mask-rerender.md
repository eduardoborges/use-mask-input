---
'use-mask-input': patch
---

Fix `withHookFormMask` scrambling input when the component re-renders while typing, for example with `watch()`: `1234` came out as `4321` on numeric masks, and array masks lost digits. The mask is now kept across re-renders instead of being removed and rebuilt on every keystroke.

Clearing a field that has a default value now reaches the form on the first try with `withHookFormMask`, as it already did with `useHookFormMask`.
