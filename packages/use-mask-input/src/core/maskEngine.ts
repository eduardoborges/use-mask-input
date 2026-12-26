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

/** Records that `mask` and `options` are what `element` is currently masked with. */
export function rememberMask(element: object, mask: Mask, options?: Options): void {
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

  stripMaxLength(target, mask, options);
  maskInstance.mask(target);
  rememberMask(target, mask, options);
}

/** Elements whose ref came off and whose mask goes with it unless they re-attach. */
const pendingRemovals = new Set<HTMLElement>();

/**
 * Ref attach for callbacks whose identity changes between renders. Pairs with
 * `detachMask`; leaves an unchanged mask alone.
 */
export function attachMask(element: HTMLElement, mask: Mask, options?: Options): void {
  pendingRemovals.delete(element);
  if (isMaskApplied(resolveMaskTarget(element), mask, options)) return;

  applyMaskToElement(element, mask, options);
}

/**
 * Ref detach for callbacks whose identity changes between renders. React calls
 * the old ref with `null` and the new one with the element in the same commit,
 * so removal waits a microtask: only an element nobody re-attached loses its mask.
 */
export function detachMask(element: HTMLElement | null): void {
  if (!element) return;

  pendingRemovals.add(element);
  queueMicrotask(() => {
    if (pendingRemovals.delete(element)) removeMask(element);
  });
}
