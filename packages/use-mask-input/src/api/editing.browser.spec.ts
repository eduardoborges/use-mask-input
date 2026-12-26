/* eslint-disable import-x/no-extraneous-dependencies */
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  afterEach, describe, expect, it,
} from 'vitest';
import { userEvent } from 'vitest/browser';

import useMaskInput from './useMaskInput';

import type { Root } from 'react-dom/client';
import type { Mask } from '../types';

/**
 * Editing masks with alternations. Guards the pinned, patched engine (see
 * `patches/`): unpatched, inputmask 5.0.10-beta.59 to beta.61 drops digits nobody
 * deleted ('12.34' became '3'), and beta.63 up to stable breaks the rest here.
 */

let active: { root: Root; host: HTMLDivElement } | null = null;

function Field({ mask }: { mask: Mask }) {
  return createElement('input', { ref: useMaskInput({ mask }) });
}

function mount(mask: Mask): HTMLInputElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  flushSync(() => root.render(createElement(Field, { mask })));
  active = { root, host };
  return host.querySelector('input') as HTMLInputElement;
}

afterEach(() => {
  active?.root.unmount();
  active?.host.remove();
  active = null;
});

const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(() => resolve(null)); });

const CASES: [Mask, string, string[]][] = [
  ['decimal', '12.34', ['12.34', '12.3', '12.']],
  ['numeric', '12.345', ['12.345', '12.34', '12.3']],
  [['99-99', '999-999'], '123456', ['123-456', '123-45_', '12-34']],
  ['phone-br', '11987654321', ['(11) 98765-4321', '(11) 9876-5432', '(11) 9876-543']],
];

describe('backspace removes one character at a time', () => {
  it.each(CASES)('%j after typing %s', async (mask, typed, expected) => {
    const input = mount(mask);
    await userEvent.click(input);
    await nextFrame();
    await userEvent.keyboard(typed);

    const seen = [input.value];
    await userEvent.keyboard('{Backspace}');
    seen.push(input.value);
    await userEvent.keyboard('{Backspace}');
    seen.push(input.value);

    expect(seen).toEqual(expected);
  });
});

const EDITS: [string, Mask, string[], string][] = [
  ['retyping a decimal after select-all + delete', 'decimal', ['7.25', '{Control>}a{/Control}{Delete}', '12.5'], '12.5'],
  ['editing the middle of a url', 'url', ['example.com', '{ArrowLeft}{ArrowLeft}{Backspace}', 'a'], 'http://example.aom'],
  ['deleting the first digit of an array mask', ['99-99', '999-999'], ['123456', '{Home}{Delete}'], '234-56_'],
];

describe('mid-value edits', () => {
  it.each(EDITS)('%s', async (_, mask, keys, expected) => {
    const input = mount(mask);
    await userEvent.click(input);
    await nextFrame();
    await userEvent.keyboard(keys.join(''));

    expect(input.value).toBe(expected);
  });

  it('empties a cleared array mask on blur', async () => {
    const input = mount(['(99) 9999-9999', '(99) 99999-9999']);
    await userEvent.click(input);
    await nextFrame();
    await userEvent.keyboard('11987654321{Control>}a{/Control}{Delete}');
    input.blur();
    await nextFrame();

    expect(input.value).toBe('');
  });
});
