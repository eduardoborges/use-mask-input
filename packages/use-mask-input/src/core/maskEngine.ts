/* eslint-disable import-x/no-extraneous-dependencies */
import inputmask from './inputmask';

import { getMaskOptions } from './maskConfig';
import { isHTMLElement } from './elementResolver';
import {
  makeMaskCacheKey, moduleInterop, removeMask, sameOptions,
} from '../utils';

import type { Mask, Options } from '../types';

/**
 * Creates a mask instance with the given mask and options.
 * Like a factory, but simpler.
 *
 * @param mask - The mask pattern
 * @param options - Optional configuration options
 * @returns A mask instance
 */
export function createMaskInstance(mask: Mask, options?: Options): ReturnType<typeof inputmask> {
  const inputmaskInstance = moduleInterop(inputmask);
  return inputmaskInstance(getMaskOptions(mask, options));
}

/**
 * Formats a raw value using the given mask, without needing a mounted element.
 * Useful for displaying already-persisted (unmasked) values in the UI.
 *
 * @param value - The raw value to format
 * @param mask - The mask pattern
 * @param options - Optional configuration options
 * @returns The masked value
 */
export function formatWithMask(value: string, mask: Mask, options?: Options): string {
  const inputmaskInstance = moduleInterop(inputmask);
  return inputmaskInstance.format(value, getMaskOptions(mask, options));
}

/**
 * Removes the mask from a formatted value, without needing a mounted element.
 * Useful for sanitizing input before sending it to the backend.
 *
 * @param value - The masked value to unformat
 * @param mask - The mask pattern
 * @param options - Optional configuration options
 * @returns The raw, unmasked value
 */
export function unformatWithMask(value: string, mask: Mask, options?: Options): string {
  const inputmaskInstance = moduleInterop(inputmask);
  return inputmaskInstance.unmask(value, getMaskOptions(mask, options));
}

/**
 * Whether a value is a complete, valid entry for the mask, without needing a
 * mounted element. Useful inside schema validators (zod, yup, vee-validate
 * rules) that only see the raw form value.
 *
 * Accepts the value masked or unmasked. `Inputmask.isValid` on its own only
 * accepts the exact masked string, so the value is run through `format` first;
 * the answer then matches what `isComplete()` reports on a field holding it.
 *
 * ponytail: the engine drops input it cannot place, the same way the field
 * does, so `'123456789012'` formats to a full cpf and passes. Length limits
 * belong in the schema. A non-empty value that formats to nothing is rejected
 * here, or `numeric` would call `'abc'` valid.
 *
 * @param value - The value to check, masked or unmasked
 * @param mask - The mask pattern
 * @param options - Optional configuration options
 * @returns True when the value is a complete, valid entry for the mask
 */
export function isValidWithMask(value: string, mask: Mask, options?: Options): boolean {
  const inputmaskInstance = moduleInterop(inputmask);
  const maskOptions = getMaskOptions(mask, options);
  const formatted = inputmaskInstance.format(value, maskOptions);
  if (value !== '' && formatted === '') return false;

  return inputmaskInstance.isValid(formatted, maskOptions) === true;
}

/**
 * Drops the native `maxlength` when the mask renders characters the user never types.
 *
 * A mask like `999.999.999-99` keeps its literals and placeholder in the value, so
 * `maxlength` counts characters nobody typed: the browser stops accepting keystrokes,
 * and inputmask copies the attribute into a validator that rejects any buffer longer
 * than it. Either way the field takes no input at all.
 *
 * Open-ended masks (`numeric`, `integer`, `decimal`) render nothing while empty, so
 * their value only ever holds what was typed and `maxlength` still caps what it says
 * it caps. Those keep the attribute. Rendering the empty value is what tells the two
 * apart, since aliases hide their real pattern.
 *
 * ponytail: the empty render is a proxy, not a proof. A mask that starts empty but
 * grows a literal later (`br-bank-agency` gains a `-` at the 6th digit) still loses
 * that many characters off the cap. Sharpen this only if someone hits it.
 *
 * @see https://github.com/eduardoborges/use-mask-input/issues/191
 * @param element - The element about to be masked
 * @param mask - The mask pattern about to be applied
 * @param options - Optional configuration options
 */
export function stripMaxLength(element: unknown, mask: Mask, options?: Options): void {
  if (!isHTMLElement(element) || !element.hasAttribute('maxlength')) return;
  if (formatWithMask('', mask, options).length === 0) return;

  element.removeAttribute('maxlength');
}

interface AppliedMask {
  instance: unknown;
  key: string;
  options?: Options;
}

/**
 * What was last applied to each element. The `with*` helpers hand React a new
 * ref on every render, so they re-attach constantly; re-masking there would
 * rebuild Inputmask's buffer and move the caret mid-typing.
 *
 * `instance` guards against a mask removed or replaced by someone else since.
 */
const appliedMasks = new WeakMap<object, AppliedMask>();

const getInstance = (element: object): unknown => (element as { inputmask?: unknown }).inputmask;

/** Every way a user edit can start, before it changes the value. */
const EDIT_EVENTS = ['keydown', 'beforeinput', 'paste', 'cut', 'drop'];

/** The value of each input at its last input event since it got focus. */
const reportedValues = new WeakMap<EventTarget, string>();

const readValue = (input: EventTarget) => String((input as HTMLInputElement).value);

/** Where React keeps the last value of an input it knew about. */
const getReactTracker = (input: EventTarget) => (
  // eslint-disable-next-line no-underscore-dangle
  (input as { _valueTracker?: { getValue: () => string; setValue: (value: string) => void } })
    ._valueTracker
);

/**
 * React ignores an input event whose value is the last one it knew about. It
 * learns about writes through its own `value` property on the element, which
 * Inputmask replaces, so it misses a value cleared by code and then ignores the
 * user typing the old one back. If it is behind when an edit starts, make it
 * take the next event whatever the value: the form may not know this one either.
 */
function unblockReact({ target }: Event): void {
  const input = target as HTMLInputElement;
  const tracker = getReactTracker(input);
  if (tracker && tracker.getValue() !== readValue(input)) tracker.setValue('\0');
}

function noteReported({ target }: Event): void {
  reportedValues.set(target as HTMLInputElement, readValue(target as HTMLInputElement));
}

/**
 * Inputmask may change the value on blur, like `clearIncomplete` does, but only
 * says so if it differs from the value at focus. Report it if the form is behind.
 */
function reportBlurChange({ target }: Event): void {
  const input = target as HTMLInputElement;
  const reported = reportedValues.get(input);
  if (getReactTracker(input) && reported !== undefined && reported !== readValue(input)) {
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  reportedValues.delete(input);
}

/** Records that `mask` and `options` are what `element` is currently masked with. */
export function rememberMask(element: HTMLElement, mask: Mask, options?: Options): void {
  // Adding the same listener again is a no-op.
  EDIT_EVENTS.forEach((type) => element.addEventListener(type, unblockReact, true));
  element.addEventListener('input', noteReported, true);
  element.addEventListener('change', noteReported, true);
  element.addEventListener('focusout', reportBlurChange);

  appliedMasks.set(element, {
    instance: getInstance(element), key: makeMaskCacheKey('', mask), options,
  });
}

/** Whether `element` still carries exactly this mask, so applying it again is a no-op. */
export function isMaskApplied(element: object, mask: Mask, options?: Options): boolean {
  const applied = appliedMasks.get(element);

  return applied?.instance !== undefined
    && applied.instance === getInstance(element)
    && applied.key === makeMaskCacheKey('', mask)
    && sameOptions(applied.options, options);
}

function resolveMaskTarget(element: HTMLElement): HTMLElement {
  if (element.nodeName === 'INPUT') return element;
  return element.querySelector('input') ?? element;
}

interface DetachedMask {
  instance: unknown;
  /** Inputmask's `value` accessor, off the element until someone claims the mask. */
  accessor?: PropertyDescriptor;
  /** What the element showed, and what reading `value` returned, when the ref came off. */
  display: string;
  value: string;
  selection: Parameters<HTMLInputElement['setSelectionRange']>;
}

/** Inputs whose ref came off, with a mask that may or may not be wanted again. */
const detachedMasks = new WeakMap<HTMLElement, DetachedMask>();

/** Removes a mask left by `detachMask`, keeping whatever was written since. */
export function discardDetachedMask(target: HTMLElement): void {
  const detached = detachedMasks.get(target);
  if (!detached) return;

  detachedMasks.delete(target);
  if (getInstance(target) !== detached.instance) return;

  const input = target as HTMLInputElement;
  const current = input.value;
  removeMask(input);
  if (current !== detached.display) input.value = current;
}

/**
 * Applies a mask to an input element.
 * If it's not a direct input, searches inside.
 *
 * @param element - The element to apply mask to
 * @param mask - The mask pattern
 * @param options - Optional configuration options
 */
export function applyMaskToElement(
  element: HTMLElement | null,
  mask: Mask,
  options?: Options,
): void {
  if (!element) return;

  const maskInstance = createMaskInstance(mask, options);
  const target = resolveMaskTarget(element);

  discardDetachedMask(target);
  stripMaxLength(target, mask, options);
  maskInstance.mask(target);
  rememberMask(target, mask, options);
}

const nativeValueOf = (input: HTMLElement): PropertyDescriptor | undefined => (
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')
);

/**
 * Ref detach for the form helpers, whose ref changes on every render.
 *
 * A re-render detaches the old ref and attaches the new one in the same commit.
 * Rebuilding the mask there loses the caret and state the value alone does not
 * carry, like a trailing decimal point, so the mask is kept for `claimMask`.
 *
 * But the ref cannot tell a re-render from React giving the element to another
 * field, whose value is written before the next ref runs. So the mask stops
 * intercepting `value` right away, and goes for good if nobody claims it.
 */
export function detachMask(element: HTMLElement | null): void {
  if (!element) return;

  const target = resolveMaskTarget(element) as HTMLInputElement;
  const instance = getInstance(target);
  if (!instance || detachedMasks.has(target)) return;

  const {
    value, selectionStart, selectionEnd, selectionDirection,
  } = target;
  const accessor = Object.getOwnPropertyDescriptor(target, 'value');
  const native = nativeValueOf(target);
  if (accessor && native) Object.defineProperty(target, 'value', native);

  const detached: DetachedMask = {
    instance,
    accessor,
    display: target.value,
    value,
    selection: [selectionStart, selectionEnd, selectionDirection ?? undefined],
  };
  detachedMasks.set(target, detached);
  queueMicrotask(() => {
    if (detachedMasks.get(target) === detached) discardDetachedMask(target);
  });
}

/**
 * Whether `element` still carries exactly this mask. If so it is kept, even when
 * its previous ref came off; if not, the caller has to apply it.
 */
export function claimMask(element: HTMLElement, mask: Mask, options?: Options): boolean {
  const target = resolveMaskTarget(element) as HTMLInputElement;
  if (!isMaskApplied(target, mask, options)) return false;

  stripMaxLength(target, mask, options);

  const detached = detachedMasks.get(target);
  if (!detached) return true;

  detachedMasks.delete(target);
  const current = target.value;
  // With `autoUnmask`, React sees the display instead of the raw value it holds
  // and writes the latter. That is not a new value: put the display back.
  const isEcho = current !== detached.display && current === detached.value;
  if (isEcho) target.value = detached.display;
  if (detached.accessor) Object.defineProperty(target, 'value', detached.accessor);

  if (isEcho) {
    const { activeElement } = target.getRootNode() as Document | ShadowRoot;
    if (target === activeElement) target.setSelectionRange(...detached.selection);
  } else {
    // A native form reset, which RHF's `reset()` does, changes what the input shows
    // behind Inputmask's back, and the mask catches up only a timeout later.
    // (With `autoUnmask`, also an alias default, value and display differ anyway.)
    const { opts } = detached.instance as { opts?: Options };
    const wasBypassed = !opts?.autoUnmask && !detached.display.includes(detached.value);
    if (current !== detached.display || wasBypassed) target.value = current;
  }
  return true;
}

/**
 * The value `element` would show once masked, without masking it.
 * Measured on a clone: masking and unmasking the element itself would replace
 * React's `value` tracking on it, and the static `format` drops integer parts.
 */
export function previewMaskedValue(element: HTMLInputElement, mask: Mask, options?: Options): string {
  const probe = element.cloneNode() as HTMLInputElement;
  probe.value = element.value;
  createMaskInstance(mask, options).mask(probe);
  const { value } = probe;
  removeMask(probe);
  return value;
}

interface SubmitSync {
  form: HTMLFormElement;
  instance: unknown;
  notify?: (input: HTMLInputElement) => void;
  remove: () => void;
}

const submitSyncs = new WeakMap<HTMLElement, SubmitSync>();

/**
 * Hands the raw value to the form on submit, for `removeMaskOnSubmit`. Inputmask
 * unmasks the element during the submit event, but form libraries submit their
 * own state, which still holds the masked value. Call it after masking, so this
 * listener runs after Inputmask's.
 */
export function syncUnmaskedOnSubmit(
  element: HTMLElement,
  options: Options | undefined,
  notify: (input: HTMLInputElement) => void,
): (() => void) | undefined {
  if (!options?.removeMaskOnSubmit) return undefined;

  const input = resolveMaskTarget(element) as HTMLInputElement;
  const { form } = input;
  if (!form) return undefined;

  // One field's sync can re-render the others in the middle of the submit event,
  // and a listener added back during an event does not run for it. So a listener
  // stays through re-renders. A new mask needs a new one: it must run after the
  // mask's own submit listener.
  const instance = getInstance(input);
  let sync = submitSyncs.get(input);
  if (!sync || sync.form !== form || sync.instance !== instance) {
    sync?.remove();
    const listener = () => submitSyncs.get(input)?.notify?.(input);
    const added: SubmitSync = {
      form,
      instance,
      remove: () => {
        form.removeEventListener('submit', listener);
        if (submitSyncs.get(input) === added) submitSyncs.delete(input);
      },
    };
    form.addEventListener('submit', listener);
    submitSyncs.set(input, added);
    sync = added;
  }

  const active = sync;
  active.notify = notify;
  return () => {
    if (active.notify !== notify) return;
    active.notify = undefined;
    queueMicrotask(() => { if (!active.notify) active.remove(); });
  };
}

/** Register options that Inputmask has no use for. `min` and `max` belong to both. */
const REGISTER_ONLY = new Set([
  'required', 'maxLength', 'minLength', 'pattern', 'validate', 'valueAsNumber', 'valueAsDate',
  'setValueAs', 'shouldUnregister', 'onChange', 'onBlur', 'disabled', 'deps', 'value',
]);

const isPlainObject = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' && value !== null
);

/** Structural equality where any two functions are equal. */
function sameShape(a: unknown, b: unknown): boolean {
  if (typeof a === 'function' && typeof b === 'function') return true;
  if (a instanceof RegExp && b instanceof RegExp) return String(a) === String(b);
  if (!isPlainObject(a) || !isPlainObject(b)) return Object.is(a, b);

  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length
    && keys.every((key) => key in b && sameShape(a[key], b[key]));
}

const maskOptionsOf = (options: Options = {}): Record<string, unknown> => (
  Object.fromEntries(Object.entries(options).filter(([key]) => !REGISTER_ONLY.has(key)))
);

/**
 * Whether going from one set of options to the other needs a new mask, which moves
 * the caret. Callers write options inline, so new functions and form rules don't.
 */
export function needsRebuild(previous?: Options, next?: Options): boolean {
  return !sameShape(maskOptionsOf(previous), maskOptionsOf(next));
}

/** Copy of `options` whose callbacks run the ones in `getLatest()`. */
export function withLiveCallbacks(
  options: Options | undefined,
  getLatest: () => Options | undefined,
): Options | undefined {
  if (!options) return options;

  return Object.fromEntries(Object.entries(options).map(([key, value]) => {
    if (typeof value !== 'function') return [key, value];

    return [key, function live(this: unknown, ...args: unknown[]) {
      const latest = (getLatest() as Record<string, unknown> | undefined)?.[key];
      return (typeof latest === 'function' ? latest : value).apply(this, args);
    }];
  })) as Options;
}
