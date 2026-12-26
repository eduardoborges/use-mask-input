/* eslint-disable import-x/no-extraneous-dependencies */
import { createElement, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useForm } from 'react-hook-form';
import {
  afterEach, describe, expect, it,
} from 'vitest';
import { userEvent } from 'vitest/browser';

import useMaskInput from './useMaskInput';
import withHookFormMask from './withHookFormMask';

import type { ReactElement } from 'react';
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
let submitted: unknown;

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

function mountElement(element: ReactElement): HTMLInputElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  flushSync(() => root.render(element));
  active = { root, host };
  return host.querySelector('input') as HTMLInputElement;
}

const mount = (props: Props) => mountElement(createElement(Form, props));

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

describe('withHookFormMask handing one element to something else', () => {
  let toggle: () => void;

  function mountToggle(render: (on: boolean) => ReactElement): HTMLInputElement {
    function Toggle() {
      const [on, setOn] = useState(false);
      toggle = () => flushSync(() => setOn(true));
      return render(on);
    }
    return mountElement(createElement(Toggle));
  }

  it('shows the full value when React reuses the input for another field', async () => {
    const input = mountToggle((on) => {
      form = useForm({ defaultValues: { a: '12345678901', b: '12345678000199' } }) as never;
      const { register } = form as unknown as UseFormReturn<{ a: string; b: string }>;
      return createElement('input', on
        ? withHookFormMask(register('b'), 'cnpj')
        : withHookFormMask(register('a'), 'cpf'));
    });
    toggle();
    await nextFrame();

    expect(input.value).toBe('12.345.678/0001-99');
  });

  it('shows the full value when the input goes to a plain field', async () => {
    const input = mountToggle((on) => {
      form = useForm({ defaultValues: { a: '12345678901', b: 'hello' } }) as never;
      const { register } = form as unknown as UseFormReturn<{ a: string; b: string }>;
      return createElement('input', on ? register('b') : withHookFormMask(register('a'), 'cpf'));
    });
    toggle();
    await nextFrame();

    expect(input.value).toBe('hello');
    expect(input.inputmask).toBeUndefined();
  });

  it('keeps the mask another API applies to the same input', async () => {
    const input = mountToggle((on) => {
      form = useForm();
      const ref = useMaskInput({ mask: 'cpf' });
      return createElement('input', on ? { ref } : withHookFormMask(form.register('a'), 'cpf'));
    });
    toggle();
    await focus(input);
    await userEvent.keyboard('12345678901');

    expect(input.value).toBe('123.456.789-01');
  });
});

describe('withHookFormMask values react-hook-form sees', () => {
  it.each([
    ['cpf', '12345678901', undefined, '123.456.789-01'],
    ['cpf', '123.456.789-01', { autoUnmask: true }, '12345678901'],
    ['decimal', '12.34', undefined, '12.34'],
  ] as [Mask, string, Options | undefined, string][])('reads an uncontrolled defaultValue through %s', (mask, defaultValue, options, expected) => {
    function Uncontrolled() {
      form = useForm();
      return createElement('input', { ...withHookFormMask(form.register('a'), mask, options), defaultValue });
    }
    mountElement(createElement(Uncontrolled));

    expect(form.getValues('a')).toBe(expected);
  });

  it('submits the raw value with removeMaskOnSubmit', async () => {
    function Submit() {
      form = useForm({ defaultValues: { a: '' } });
      form.watch('a');
      return createElement(
        'form',
        { onSubmit: form.handleSubmit((data) => { submitted = data; }) },
        createElement('input', withHookFormMask(form.register('a'), 'phone-br', { removeMaskOnSubmit: true })),
        createElement('button', null, 'go'),
      );
    }
    const input = mountElement(createElement(Submit));
    await focus(input);
    await userEvent.keyboard('11987654321');
    await userEvent.click(document.querySelector('button') as HTMLButtonElement);
    await nextFrame();

    expect(submitted).toEqual({ a: '11987654321' });
  });
});

