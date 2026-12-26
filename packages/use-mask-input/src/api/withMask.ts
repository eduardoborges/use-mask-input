/* eslint-disable import-x/no-extraneous-dependencies */
import inputmask from '../core/inputmask';

import { getMaskOptions } from '../core/maskConfig';
import { stripMaxLength } from '../core/maskEngine';
import { makeMaskCacheKey, sameOptions, setValueApi } from '../utils';
import isServer from '../utils/isServer';
import interopDefaultSync from '../utils/moduleInterop';

import type { Input, Mask, Options, UseMaskInputReturn } from '../types';

interface AppliedMask {
  instance: unknown;
  key: string;
  options?: Options;
}

/**
 * What `withMask` last applied to each element. Callbacks are per call, so an
 * inline `ref={withMask('cpf')}` re-attaches on every render; re-masking there
 * would rebuild Inputmask's buffer and send the caret to the end.
 *
 * `instance` guards against a mask removed or replaced by someone else since.
 */
const appliedMasks = new WeakMap<object, AppliedMask>();

const getInstance = (input: Input): unknown => (input as { inputmask?: unknown }).inputmask;

function isAlreadyApplied(input: Input, key: string, options?: Options): boolean {
  const applied = appliedMasks.get(input);

  return applied?.instance !== undefined
    && applied.instance === getInstance(input)
    && applied.key === key
    && sameOptions(applied.options, options);
}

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

    const key = makeMaskCacheKey('', mask);
    if (isAlreadyApplied(input, key, options)) return;

    const maskInput = interopDefaultSync(inputmask)(getMaskOptions(mask, options));
    stripMaxLength(input, mask, options);
    maskInput.mask(input as HTMLElement);
    appliedMasks.set(input, { instance: getInstance(input), key, options });
  }) as UseMaskInputReturn;

  return setValueApi(callback, () => currentInput);
}
