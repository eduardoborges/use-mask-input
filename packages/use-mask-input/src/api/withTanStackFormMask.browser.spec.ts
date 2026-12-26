/* eslint-disable import-x/no-extraneous-dependencies */
import { createElement, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  afterEach, describe, expect, it,
} from 'vitest';
import { userEvent } from 'vitest/browser';

import withTanStackFormMask from './withTanStackFormMask';

import type { InputHTMLAttributes } from 'react';
import type { Root } from 'react-dom/client';
import type { Mask, TanStackFormInputProps } from '../types';

/**
 * A field value is controlled, so every keystroke renders and hands React a new
 * ref: always without a `ref` of its own, and with an inline one.
 */

let active: { root: Root; host: HTMLDivElement } | null = null;
let setShown: (shown: boolean) => void;

function Field({ mask, withRef }: { mask: Mask; withRef: boolean }) {
  const [value, setValue] = useState('');
  const [shown, updateShown] = useState(true);
  setShown = (next) => flushSync(() => updateShown(next));
  if (!shown) return null;

  const props: TanStackFormInputProps = {
    name: 'a',
    value,
    onChange: (event) => setValue(event.target.value),
    ...(withRef && { ref: () => {} }),
  };
  return createElement(
    'input',
    withTanStackFormMask(props, mask) as InputHTMLAttributes<HTMLInputElement>,
  );
}

function mount(mask: Mask, withRef: boolean): HTMLInputElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  flushSync(() => root.render(createElement(Field, { mask, withRef })));
  active = { root, host };
  return host.querySelector('input') as HTMLInputElement;
}

afterEach(() => {
  active?.root.unmount();
  active?.host.remove();
  active = null;
});

const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(() => resolve(null)); });

const CASES: [Mask, string, string, string][] = [
  ['integer', '1234', '1234', '123'],
  ['decimal', '12.34', '12.34', '12.3'],
  ['currency', '1234.56', '$ 1,234.56', '$ 1,234.50'],
  [['99-99', '999-999'], '123456', '123-456', '123-45_'],
];

describe.each([
  ['without a ref', false],
  ['with an inline ref', true],
])('withTanStackFormMask %s', (_, withRef) => {
  it.each(CASES)('%j keeps typing order and backspace', async (mask, typed, full, erased) => {
    const input = mount(mask, withRef);
    await userEvent.click(input);
    await nextFrame();

    await userEvent.keyboard(typed);
    expect(input.value).toBe(full);

    await userEvent.keyboard('{Backspace}');
    expect(input.value).toBe(erased);
  });

  it('removes the mask once the input unmounts', async () => {
    const input = mount('cpf', withRef);
    expect(input.inputmask).toBeDefined();

    setShown(false);
    await nextFrame();

    expect(input.inputmask).toBeUndefined();
  });
});
