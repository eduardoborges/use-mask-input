import {
  applyMaskToElement, claimMask, detachMask, syncUnmaskedOnSubmit,
} from '../core';
import { makeMaskCacheKey, setPrevRef, setValueApi } from '../utils';

import type { ChangeEvent, RefCallback } from 'react';

import type {
  Mask, Options, TanStackFormInputProps, UseTanStackFormMaskReturn,
} from '../types';

type MaskedRefCallback = RefCallback<HTMLElement | null> & {
  currentElement?: HTMLElement | null;
  /** Of the last render: this ref outlives renders when the caller's own is stable. */
  onChange?: TanStackFormInputProps['onChange'];
};

const refCache = new WeakMap<
  RefCallback<HTMLElement | null>,
  Map<string, RefCallback<HTMLElement | null>>
>();

function createMaskedRef(
  inputProps: TanStackFormInputProps,
  mask: Mask,
  options?: Options,
): MaskedRefCallback {
  let stopSubmitSync: (() => void) | undefined;

  const maskedRef: MaskedRefCallback = (input) => {
    stopSubmitSync?.();
    if (!input) detachMask(maskedRef.currentElement ?? null);
    maskedRef.currentElement = input;
    if (input && !claimMask(input, mask, options)) applyMaskToElement(input, mask, options);
    inputProps.ref?.(input);
    if (!input) return;

    stopSubmitSync = syncUnmaskedOnSubmit(input, options, (target) => {
      maskedRef.onChange?.({
        target, currentTarget: target, type: 'change', preventDefault() {}, persist() {},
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

  if (!ref) {
    const maskedRef = createMaskedRef(inputProps, mask, options);
    maskedRef.onChange = inputProps.onChange;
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
    maskCache?.set(cacheKey, createMaskedRef(inputProps, mask, options));
  }

  const maskedRef = maskCache?.get(cacheKey) as MaskedRefCallback;
  maskedRef.onChange = inputProps.onChange;
  const result = {
    ...inputProps,
    ref: maskedRef,
  } as unknown as UseTanStackFormMaskReturn<T>;
  setValueApi(result, () => maskedRef.currentElement ?? null);

  setPrevRef(result, ref);
  return result;
}
