---
'use-mask-input': patch
---

Fix `withHookFormMask` and `withTanStackFormMask` scrambling input when the component re-renders while typing, for example with `watch()` or a controlled value: `1234` came out as `4321` on numeric masks, and array masks lost digits. The mask is now kept across re-renders as long as the mask and its options are the same. An inline function in the options still counts as a change, so keep those stable.

Clearing a field that has a default value now reaches the form on the first try with `withHookFormMask`, as it already did with `useHookFormMask`.
