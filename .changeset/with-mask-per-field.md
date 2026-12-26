---
'use-mask-input': patch
---

Fix `withMask` sharing one callback between fields with the same mask, which made `unmaskedValue()` and `isComplete()` on every field read the last one attached. Each call now returns its own callback, so `withMask(m) !== withMask(m)`. Re-renders don't re-apply an unchanged mask, so the caret stays where it was, now with `options` too.
