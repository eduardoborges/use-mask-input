import {
  applyMaskToElement, claimMask, detachMask, findInputElement, noteMaskAttach, noteMaskRender,
  previewMaskedValue, syncUnmaskedOnSubmit,
} from '../core';
import {
  makeMaskCacheKey, removeMask, setPrevRef, setValueApi,
} from '../utils';

import type { RefCallback } from 'react';
import type { FieldValues } from 'react-hook-form';

import type {
  Mask, Options, UseFormRegisterReturn, UseHookFormMaskReturn,
} from '../types';

type MaskedRefCallback = RefCallback<HTMLElement | null> & {
  currentElement?: HTMLElement | null;
};

const refCache = new WeakMap<
  RefCallback<HTMLElement | null>,
  Map<string, RefCallback<HTMLElement | null>>
>();

/**
 * Enhances a React Hook Form register return object with mask support.
 * Takes an already registered field and adds mask to it.
 * Useful when you registered the field before.
 *
 * @param register - The register return object from React Hook Form
 * @param mask - The mask pattern to apply
 * @param options - Optional mask configuration options
 * @returns A new register return object with mask applied
 */
export default function withHookFormMask(
  register: UseFormRegisterReturn,
  mask: Mask,
  options?: Options,
): UseHookFormMaskReturn<FieldValues> {
  const { ref } = register as UseHookFormMaskReturn<FieldValues>;

  // null ref — nothing to cache, return as-is.
  if (!ref) {
    const result = {
      ...register,
      ref: null as unknown as RefCallback<HTMLElement | null>,
    } as UseHookFormMaskReturn<FieldValues>;
    setValueApi(result, () => null);
    setPrevRef(result, ref);
    return result;
  }

  if (!refCache.has(ref)) {
    refCache.set(ref, new Map());
  }
  const maskCache = refCache.get(ref);
  const cacheKey = makeMaskCacheKey(register.name, mask);

  noteMaskRender(register.name, mask, options);

  if (!maskCache?.has(cacheKey)) {
    let stopSubmitSync: (() => void) | undefined;

    const maskedRef = ((input: HTMLElement | null) => {
      stopSubmitSync?.();
      if (!input) detachMask(maskedRef.currentElement ?? null, register.name, mask, options);
      maskedRef.currentElement = input;
      if (!input) {
        ref(input);
        return;
      }

      noteMaskAttach(register.name, mask, options);
      if (claimMask(input, mask, options)) {
        ref(input);
      } else {
        removeMask(input);
        // RHF reads an input's own `defaultValue` off the element: show it masked.
        const field = findInputElement(input) as HTMLInputElement | null;
        if (field?.value) field.value = previewMaskedValue(field, mask, options);
        // RHF before the mask: it writes the field's value onto the element, and
        // masking first leaves Inputmask's buffer out of sync with it (#193).
        ref(input);
        applyMaskToElement(input, mask, options);
      }

      stopSubmitSync = syncUnmaskedOnSubmit(input, options, (target) => {
        register.onChange({ target, type: 'change' });
      });
    }) as MaskedRefCallback;

    maskCache?.set(cacheKey, maskedRef);
  }

  const maskedRef = maskCache?.get(cacheKey) as MaskedRefCallback | undefined;
  const result = {
    ...register,
    ref: maskedRef,
  } as UseHookFormMaskReturn<FieldValues>;
  setValueApi(result, () => maskedRef?.currentElement ?? null);

  setPrevRef(result, ref);

  return result;
}
