import {
  applyMaskToElement, claimMask, detachMask, findInputElement, noteMaskAttach, noteMaskRender,
  syncUnmaskedOnSubmit,
} from '../core';
import {
  makeMaskCacheKey, removeMask, setPrevRef, setValueApi,
} from '../utils';

import type { ChangeEvent, RefCallback } from 'react';

import type {
  Mask, Options, TanStackFormInputProps, UseTanStackFormMaskReturn,
} from '../types';

type MaskedRefCallback = RefCallback<HTMLElement | null> & {
  currentElement?: HTMLElement | null;
};

const refCache = new WeakMap<
  RefCallback<HTMLElement | null>,
  Map<string, RefCallback<HTMLElement | null>>
>();

function createMaskedRef(
  inputProps: TanStackFormInputProps,
  name: string,
  mask: Mask,
  options?: Options,
): MaskedRefCallback {
  let stopSubmitSync: (() => void) | undefined;

  const maskedRef: MaskedRefCallback = (input) => {
    stopSubmitSync?.();
    if (!input) detachMask(maskedRef.currentElement ?? null, name, mask, options);
    maskedRef.currentElement = input;
    if (input) {
      noteMaskAttach(name, mask, options);
      if (!claimMask(input, mask, options)) {
        const field = findInputElement(input) as HTMLInputElement | null;
        // Two fields that swapped inputs: React already wrote this one's value, but
        // through the other field's mask, which may have cut it.
        if (field?.inputmask) {
          removeMask(field);
          if (inputProps.value !== undefined) field.value = String(inputProps.value);
        }
        applyMaskToElement(input, mask, options);
      }
    }
    inputProps.ref?.(input);
    if (!input) return;

    stopSubmitSync = syncUnmaskedOnSubmit(input, options, (target) => {
      inputProps.onChange?.({
        target, currentTarget: target, type: 'change',
      } as ChangeEvent<HTMLInputElement>);
    });
  };

  return maskedRef;
}

/**
 * Enhances TanStack Form-compatible input props with mask support.
 * Works with objects returned by field.getInputProps().
 */
export default function withTanStackFormMask<T extends TanStackFormInputProps>(
  inputProps: T,
  mask: Mask,
  options?: Options,
): UseTanStackFormMaskReturn<T> {
  const { ref } = inputProps;
  const name = inputProps.name ?? '';

  noteMaskRender(name, mask, options);

  if (!ref) {
    const maskedRef = createMaskedRef(inputProps, name, mask, options);
    const result = {
      ...inputProps,
      ref: maskedRef,
    } as unknown as UseTanStackFormMaskReturn<T>;
    setValueApi(result, () => maskedRef.currentElement ?? null);

    setPrevRef(result, ref);
    return result;
  }

  if (!refCache.has(ref)) {
    refCache.set(ref, new Map());
  }

  const maskCache = refCache.get(ref);
  const cacheKey = makeMaskCacheKey(name, mask);

  if (!maskCache?.has(cacheKey)) {
    maskCache?.set(cacheKey, createMaskedRef(inputProps, name, mask, options));
  }

  const maskedRef = maskCache?.get(cacheKey) as MaskedRefCallback | undefined;
  const result = {
    ...inputProps,
    ref: maskedRef,
  } as unknown as UseTanStackFormMaskReturn<T>;
  setValueApi(result, () => maskedRef?.currentElement ?? null);

  setPrevRef(result, ref);
  return result;
}
