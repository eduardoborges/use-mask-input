/* eslint-disable import-x/no-extraneous-dependencies */
import { createElement, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  afterEach, describe, expect, it,
} from 'vitest';
import { userEvent } from 'vitest/browser';

import withMask from './withMask';
import { removeMask } from '../utils';

import type { Root } from 'react-dom/client';
import type { Mask, Options, UseMaskInputReturn } from '../types';

let active: { root: Root; host: HTMLDivElement } | null = null;
let first: UseMaskInputReturn;
let second: UseMaskInputReturn;
let update: (mask: Mask, options?: Options) => void;

function mount(initialMask: Mask, initialOptions?: Options): HTMLInputElement[] {
  function Form() {
    const [{ mask, options }, set] = useState({ mask: initialMask, options: initialOptions });
    update = (nextMask, nextOptions) => flushSync(
      () => set({ mask: nextMask, options: nextOptions }),
    );
    first = withMask(mask, options);
    second = withMask(mask, options);
    return createElement(
      'div',
      null,
      createElement('input', { ref: first }),
      createElement('input', { ref: second }),
    );
  }

  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  flushSync(() => root.render(createElement(Form)));
  active = { root, host };
  return [...host.querySelectorAll('input')];
}

afterEach(() => {
  active?.root.unmount();
  active?.host.remove();
  active = null;
});

const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(() => resolve(null)); });

async function type(input: HTMLInputElement, text: string) {
  await userEvent.click(input);
  await nextFrame();
  await userEvent.keyboard(text);
}

describe('withMask with real inputs', () => {
  it('keeps two fields with the same mask independent (#221)', async () => {
    const [a, b] = mount('cpf');
    await type(a, '12345678901');
    await type(b, '987');

    expect(first.unmaskedValue()).toBe('12345678901');
    expect(first.isComplete()).toBe(true);
    expect(second.unmaskedValue()).toBe('987');
    expect(second.isComplete()).toBe(false);
  });

  it.each([
    ['without options', undefined],
    ['with inline options', { placeholder: '_' }],
  ])('keeps the caret across re-renders %s', async (_, options) => {
    const [a] = mount('cpf', options);
    await type(a, '12345678901');
    a.setSelectionRange(2, 2);
    const instance = a.inputmask;

    update('cpf', options && { ...options });

    expect(a.inputmask).toBe(instance);
    expect(a.selectionStart).toBe(2);
    expect(first.unmaskedValue()).toBe('12345678901');
  });

  it('re-applies when the mask or the options change', async () => {
    const [a] = mount('999-999');
    await type(a, '123456');

    update('99-99-99');
    expect(a.value).toBe('12-34-56');

    const instance = a.inputmask;
    update('99-99-99', { placeholder: '#' });
    expect(a.inputmask).not.toBe(instance);
  });

  it('re-applies when the mask was removed in between', () => {
    const [a] = mount('cpf');
    removeMask(a);
    expect(a.inputmask).toBeUndefined();

    update('cpf');
    expect(a.inputmask).toBeDefined();
  });
});
