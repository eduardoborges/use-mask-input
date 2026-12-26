/* eslint-disable import-x/no-extraneous-dependencies */
import { useForm } from '@tanstack/react-form';
import { createElement, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  afterEach, describe, expect, it,
} from 'vitest';
import { userEvent } from 'vitest/browser';

import withTanStackFormMask from './withTanStackFormMask';

import type { AnyFieldApi } from '@tanstack/react-form';
import type { FormEvent, InputHTMLAttributes } from 'react';
import type { Root } from 'react-dom/client';
import type { Mask, Options, TanStackFormInputProps } from '../types';

/**
 * A field value is controlled, so every keystroke renders and hands React a new
 * ref: always without a `ref` of its own, and with an inline one.
 */

let active: { root: Root; host: HTMLDivElement } | null = null;
let setShown: (shown: boolean) => void;

function Field({ mask, withRef, options }: { mask: Mask; withRef: boolean; options?: Options }) {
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
    withTanStackFormMask(props, mask, options) as InputHTMLAttributes<HTMLInputElement>,
  );
}

function mount(mask: Mask, withRef: boolean, options?: Options): HTMLInputElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  flushSync(() => root.render(createElement(Field, { mask, withRef, options })));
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

  it('clears an incomplete value on blur with clearIncomplete', async () => {
    const input = mount('99/99/9999', withRef, { clearIncomplete: true });
    await userEvent.click(input);
    await nextFrame();
    await userEvent.keyboard('2');
    input.blur();
    await nextFrame();

    expect(input.value).toBe('');
  });

  it('removes the mask once the input unmounts', async () => {
    const input = mount('cpf', withRef);
    expect(input.inputmask).toBeDefined();

    setShown(false);
    await nextFrame();

    expect(input.inputmask).toBeUndefined();
  });
});

describe('withTanStackFormMask when inputs change fields', () => {
  it('shows full values after two fields swap inputs', () => {
    let swap: () => void = () => {};
    const fields = [
      { name: 'cpf', value: '12345678901', mask: 'cpf' },
      { name: 'cnpj', value: '12345678000199', mask: 'cnpj' },
    ];
    function Swap() {
      const [order, setOrder] = useState([0, 1]);
      swap = () => flushSync(() => setOrder([1, 0]));
      return createElement('div', null, ...order.map((i) => createElement('input', withTanStackFormMask(
        { name: fields[i].name, value: fields[i].value, onChange: () => {} },
        fields[i].mask,
      ) as InputHTMLAttributes<HTMLInputElement>)));
    }
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    flushSync(() => root.render(createElement(Swap)));
    active = { root, host };

    swap();

    expect([...host.querySelectorAll('input')].map((input) => input.value))
      .toEqual(['12.345.678/0001-99', '123.456.789-01']);
  });
});

describe('withTanStackFormMask with autoUnmask and a controlled value', () => {
  it.each([['document', false], ['shadow root', true]])('keeps the caret in a %s', async (_, inShadow) => {
    let state = '';
    function Controlled() {
      const [value, setValue] = useState('');
      state = value;
      return createElement('input', withTanStackFormMask(
        { value, onChange: (event) => setValue(event.target.value) },
        'cpf',
        { autoUnmask: true },
      ) as InputHTMLAttributes<HTMLInputElement>);
    }
    const host = document.createElement('div');
    document.body.appendChild(host);
    const container = inShadow ? host.attachShadow({ mode: 'open' }) : host;
    const root = createRoot(container);
    flushSync(() => root.render(createElement(Controlled)));
    active = { root, host };

    const input = container.querySelector('input') as HTMLInputElement;
    await userEvent.click(input);
    await nextFrame();
    await userEvent.keyboard('12345678901');
    expect(state).toBe('12345678901');

    input.setSelectionRange(2, 2);
    await userEvent.keyboard('{Delete}9');
    expect(state).toBe('12945678901');
    expect(input.selectionStart).toBe(4);
  });
});

describe('withTanStackFormMask with a mask that starts with fixed text', () => {
  it('empties the form when the value is erased and the field left', async () => {
    let state = '';
    function Controlled() {
      const [value, setValue] = useState('');
      state = value;
      return createElement('input', withTanStackFormMask(
        { value, onChange: (event) => setValue(event.target.value) },
        'url',
      ) as InputHTMLAttributes<HTMLInputElement>);
    }
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    flushSync(() => root.render(createElement(Controlled)));
    active = { root, host };

    const input = host.querySelector('input') as HTMLInputElement;
    await userEvent.click(input);
    await nextFrame();
    await userEvent.keyboard(`https://foo${'{Backspace}'.repeat(14)}`);
    input.blur();
    await nextFrame();

    expect(input.value).toBe('');
    expect(state).toBe('');
  });
});

describe('withTanStackFormMask with a real TanStack form', () => {
  it('clears an incomplete value from the form on blur with clearIncomplete', async () => {
    let state: unknown;
    function RealForm() {
      const form = useForm({ defaultValues: { a: '' } });
      return createElement(form.Field, { name: 'a' } as never, ((field: AnyFieldApi) => {
        state = field.state.value;
        return createElement('input', withTanStackFormMask({
          name: field.name,
          value: field.state.value,
          onBlur: field.handleBlur,
          onChange: (event) => field.handleChange(event.target.value),
        }, '99/99/9999', { clearIncomplete: true }) as InputHTMLAttributes<HTMLInputElement>);
      }) as never);
    }
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    flushSync(() => root.render(createElement(RealForm)));
    active = { root, host };

    const input = host.querySelector('input') as HTMLInputElement;
    await userEvent.click(input);
    await nextFrame();
    await userEvent.keyboard('2');
    input.blur();
    await nextFrame();

    expect(input.value).toBe('');
    expect(state).toBe('');
  });

  it('submits the raw value with removeMaskOnSubmit', async () => {
    let submitted: unknown;
    function RealForm() {
      const form = useForm({
        defaultValues: { a: '' },
        onSubmit: ({ value }) => { submitted = value; },
      });
      return createElement(
        'form',
        { onSubmit: (event: FormEvent) => { event.preventDefault(); form.handleSubmit(); } },
        createElement(form.Field, { name: 'a' } as never, ((field: AnyFieldApi) => createElement(
          'input',
          withTanStackFormMask({
            name: field.name,
            value: field.state.value,
            onChange: (event) => field.handleChange(event.target.value),
          }, 'phone-br', { removeMaskOnSubmit: true }) as InputHTMLAttributes<HTMLInputElement>,
        )) as never),
        createElement('button', null, 'go'),
      );
    }
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    flushSync(() => root.render(createElement(RealForm)));
    active = { root, host };

    const input = host.querySelector('input') as HTMLInputElement;
    await userEvent.click(input);
    await nextFrame();
    await userEvent.keyboard('11987654321');
    expect(input.value).toBe('(11) 98765-4321');
    await userEvent.click(host.querySelector('button') as HTMLButtonElement);
    await nextFrame();

    expect(submitted).toEqual({ a: '11987654321' });
  });
});

