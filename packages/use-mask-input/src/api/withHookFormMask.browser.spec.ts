/* eslint-disable import-x/no-extraneous-dependencies */
import { createElement, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useForm } from 'react-hook-form';
import {
  afterEach, describe, expect, it,
} from 'vitest';
import { userEvent } from 'vitest/browser';

import withHookFormMask from './withHookFormMask';

import type { Root } from 'react-dom/client';
import type { UseFormReturn } from 'react-hook-form';
import type { Mask, Options } from '../types';

/**
 * `register()` hands out a new ref on every render, and `watch()` renders on
 * every keystroke, so each key detaches and re-attaches the masked ref.
 */

let active: { root: Root; host: HTMLDivElement } | null = null;
let form: UseFormReturn<{ a: string }>;
let setMask: (mask: Mask) => void;
let setShown: (shown: boolean) => void;

interface Props { mask: Mask; options?: Options; defaultValue?: string }

function Form({ mask: initialMask, options, defaultValue = '' }: Props) {
  const [mask, updateMask] = useState<Mask>(initialMask);
  const [shown, updateShown] = useState(true);
  setMask = (next) => flushSync(() => updateMask(next));
  setShown = (next) => flushSync(() => updateShown(next));
  form = useForm({ defaultValues: { a: defaultValue } });
  form.watch('a');
  if (!shown) return null;
  return createElement('input', withHookFormMask(form.register('a'), mask, options && { ...options }));
}

function mount(props: Props): HTMLInputElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  flushSync(() => root.render(createElement(Form, props)));
  active = { root, host };
  return host.querySelector('input') as HTMLInputElement;
}

afterEach(() => {
  active?.root.unmount();
  active?.host.remove();
  active = null;
});

const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(() => resolve(null)); });

async function focus(input: HTMLInputElement) {
  await userEvent.click(input);
  await nextFrame();
}

const CASES: [Mask, string, string, string][] = [
  ['integer', '1234', '1234', '123'],
  ['numeric', '1234.5', '1234.5', '1234.'],
  ['decimal', '12.34', '12.34', '12.3'],
  ['percentage', '50', '50 %', '5 %'],
  ['currency', '1234.56', '$ 1,234.56', '$ 1,234.50'],
  ['cpf', '12345678901', '123.456.789-01', '123.456.789-0_'],
  [['99-99', '999-999'], '123456', '123-456', '123-45_'],
];

describe('withHookFormMask re-rendering on every keystroke', () => {
  it.each(CASES)('%j keeps typing order and backspace', async (mask, typed, full, erased) => {
    const input = mount({ mask });
    await focus(input);

    await userEvent.keyboard(typed);
    expect(input.value).toBe(full);
    expect(form.getValues('a')).toBe(full);

    await userEvent.keyboard('{Backspace}');
    expect(input.value).toBe(erased);
    expect(form.getValues('a')).toBe(erased);
  });

  it('keeps the caret when editing mid-value, with inline options', async () => {
    const input = mount({ mask: 'cpf', options: { placeholder: '_' } });
    await focus(input);
    await userEvent.keyboard('12345678901');
    input.setSelectionRange(2, 2);

    await userEvent.keyboard('{Delete}9');

    expect(input.value).toBe('129.456.789-01');
    expect(input.selectionStart).toBe(4);
  });

  it('stores the unmasked value with autoUnmask', async () => {
    const input = mount({ mask: 'cpf', options: { autoUnmask: true } });
    await focus(input);
    await userEvent.keyboard('12345678901');

    expect(form.getValues('a')).toBe('12345678901');
  });
});

describe('withHookFormMask staying in sync with the form', () => {
  it('reports the first select-all + delete of a default value (#193)', async () => {
    const input = mount({ mask: 'cpf', defaultValue: '12345678901' });
    expect(input.value).toBe('123.456.789-01');
    await focus(input);

    await userEvent.keyboard('{Control>}a{/Control}{Delete}');

    expect(form.getValues('a')).toBe('');
  });

  it('follows reset() and setValue(), then keeps accepting input', async () => {
    const input = mount({ mask: 'cpf' });
    await focus(input);
    await userEvent.keyboard('12345678901');

    flushSync(() => form.reset({ a: '98765432100' }));
    expect(input.value).toBe('987.654.321-00');

    flushSync(() => form.setValue('a', '11122233344'));
    expect(input.value).toBe('111.222.333-44');

    flushSync(() => form.reset({ a: '' }));
    expect(input.value).toBe('');

    await focus(input);
    await userEvent.keyboard('555');
    expect(form.getValues('a')).toBe('555.___.___-__');
  });

  it('applies a mask that changes between renders', async () => {
    const input = mount({ mask: '999-999' });
    await focus(input);
    await userEvent.keyboard('123456');

    setMask('99-99-99');

    expect(input.value).toBe('12-34-56');
  });

  it('removes the mask once the input unmounts', async () => {
    const input = mount({ mask: 'cpf' });
    expect(input.inputmask).toBeDefined();

    setShown(false);
    await nextFrame();

    expect(input.inputmask).toBeUndefined();
  });
});
