/* eslint-disable import-x/no-extraneous-dependencies */
import inputmask from '../core/inputmask';

import { getMaskOptions } from '../core/maskConfig';
import { claimMask, discardDetachedMask, rememberMask, stripMaxLength } from '../core/maskEngine';
import { setValueApi } from '../utils';
import isServer from '../utils/isServer';
import interopDefaultSync from '../utils/moduleInterop';

import type { Input, Mask, Options, UseMaskInputReturn } from '../types';

/**
 * Higher-order function that creates a ref callback for applying input masks.
 * Simple function to apply mask via ref. No hooks, no drama.
 *
 * @param mask - The mask pattern to apply
 * @param options - Optional mask configuration options
 * @returns A ref callback function that applies the mask
 */
export default function withMask(mask: Mask, options?: Options): UseMaskInputReturn {
  // One per call: two fields sharing a mask must not share this (#221).
  let currentInput: Input | null = null;

  const callback = ((input: Input | null): void => {
    if (isServer || mask === null || !input) return;

    currentInput = input;
    // An inline `ref={withMask('cpf')}` re-attaches on every render.
    if (claimMask(input, mask, options)) return;

    discardDetachedMask(input);
    const maskInput = interopDefaultSync(inputmask)(getMaskOptions(mask, options));
    stripMaxLength(input, mask, options);
    maskInput.mask(input as HTMLElement);
    rememberMask(input, mask, options);
  }) as UseMaskInputReturn;

  return setValueApi(callback, () => currentInput);
}
