/* eslint-disable import-x/no-extraneous-dependencies */
import { createElement, startTransition, useState } from 'react';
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

  it.each(['integer', 'cpf'] as Mask[])('forgets the value after a submit handler resets the focused %s field', async (mask) => {
    const submits: unknown[] = [];
    function Submit() {
      form = useForm();
      return createElement(
        'form',
        { onSubmit: form.handleSubmit((data) => { submits.push(data.a); form.reset(); }) },
        createElement('input', withHookFormMask(form.register('a'), mask)),
      );
    }
    const input = mountElement(createElement(Submit));
    await focus(input);
    await userEvent.keyboard('12345{Enter}');
    await nextFrame();
    expect(input.value).toBe('');
    expect(form.getValues('a')).toBe('');

    await userEvent.keyboard('{Enter}');
    await nextFrame();
    expect(submits).toHaveLength(2);
    expect(submits[1]).toBe('');
  });

  it('keeps every digit on an alias that unmasks by default', async () => {
    function Watched() {
      form = useForm({ defaultValues: { a: '' } });
      form.watch();
      return createElement('input', withHookFormMask(form.register('a'), 'brl-currency'));
    }
    const input = mountElement(createElement(Watched));
    await focus(input);
    await userEvent.keyboard('1234,56');

    expect(input.value).toBe('1234,56');
    expect(form.getValues('a')).toBe('1234,56');
  });

  it('submits every field raw with removeMaskOnSubmit in a watched form', async () => {
    let result: unknown;
    const options = { removeMaskOnSubmit: true };
    function Watched() {
      const { register, handleSubmit, watch } = useForm();
      watch();
      return createElement(
        'form',
        { onSubmit: handleSubmit((data) => { result = data; }) },
        createElement('input', withHookFormMask(register('a'), '(99) 99999-9999', options)),
        createElement('input', withHookFormMask(register('b'), '999.999.999-99', options)),
        createElement('button', null, 'go'),
      );
    }
    const first = mountElement(createElement(Watched));
    const second = first.nextElementSibling as HTMLInputElement;
    await focus(first);
    await userEvent.keyboard('11987654321');
    await focus(second);
    await userEvent.keyboard('12345678901');
    await userEvent.click(second.nextElementSibling as HTMLElement);
    await nextFrame();

    expect(result).toEqual({ a: '11987654321', b: '12345678901' });
  });

  it('clears an incomplete value from a watched form on blur', async () => {
    function Watched() {
      form = useForm({ defaultValues: { a: '' } });
      form.watch();
      return createElement('input', withHookFormMask(form.register('a'), '99/99/9999', { clearIncomplete: true }));
    }
    const input = mountElement(createElement(Watched));
    await focus(input);
    await userEvent.keyboard('2');
    input.blur();
    await nextFrame();

    expect(input.value).toBe('');
    expect(form.getValues('a')).toBe('');
  });

  it('does not touch the form when the user only tabs through a field', async () => {
    const changes: string[] = [];
    function Tabbed() {
      form = useForm({ defaultValues: { a: '12345678901' } });
      const field = withHookFormMask(form.register('a', { onChange: (event) => { changes.push(event.target.value); } }), 'cpf');
      return createElement('div', null, createElement('input', field), createElement('button', null, 'x'));
    }
    const input = mountElement(createElement(Tabbed));
    await focus(input);
    await userEvent.keyboard('{Tab}');
    await nextFrame();

    expect(document.activeElement).not.toBe(input);
    expect(changes).toEqual([]);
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

  it('shows the full value in a plain field even if the helper still ran', async () => {
    const input = mountToggle((on) => {
      form = useForm({ defaultValues: { a: '12345678901', b: 'hello' } }) as never;
      const { register } = form as unknown as UseFormReturn<{ a: string; b: string }>;
      const masked = withHookFormMask(register('a'), 'cpf');
      return createElement('input', on ? register('b') : masked);
    });
    await nextFrame();
    toggle();
    expect(input.value).toBe('hello');

    await focus(input);
    await userEvent.keyboard('{End}!');
    expect((form as unknown as UseFormReturn<{ b: string }>).getValues('b')).toBe('hello!');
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

describe('withHookFormMask in a time-sliced render', () => {
  it.each([['integer', '1234'], ['decimal', '12.34']])('keeps typing order on %s', async (mask, typed) => {
    function Slow() {
      const start = performance.now();
      while (performance.now() - start < 6);
      return null;
    }
    function Concurrent() {
      const [tick, setTick] = useState(0);
      form = useForm({ defaultValues: { a: '' } });
      const field = withHookFormMask(form.register('a'), mask);
      const onChange: typeof field.onChange = (event) => {
        startTransition(() => setTick((n) => n + 1));
        return field.onChange(event);
      };
      return createElement(
        'div',
        null,
        createElement('input', { ...field, onChange }),
        ...[1, 2, 3].map((key) => createElement(Slow, { key: `${key}-${tick}` })),
      );
    }
    const input = mountElement(createElement(Concurrent));
    await focus(input);
    await [...typed].reduce(async (previous, key) => {
      await previous;
      await userEvent.keyboard(key);
      await new Promise((resolve) => { setTimeout(resolve, 60); });
    }, Promise.resolve());

    expect(input.value).toBe(typed);
  });
});
