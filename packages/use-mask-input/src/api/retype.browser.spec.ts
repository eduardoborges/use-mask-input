/* eslint-disable import-x/no-extraneous-dependencies */
import { userEvent } from 'vitest/browser';
import { createElement, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useForm } from 'react-hook-form';
import {
  afterEach, describe, expect, it,
} from 'vitest';

import useHookFormMask from './useHookFormMask';
import useMaskInput from './useMaskInput';
import withHookFormMask from './withHookFormMask';
import withMask from './withMask';
import withTanStackFormMask from './withTanStackFormMask';

import type { ChangeEvent, InputHTMLAttributes } from 'react';
import type { Root } from 'react-dom/client';

/**
 * React drops an input event whose value is the last one it knew about, and
 * learns about writes through its own `value` property, which Inputmask replaces.
 * So after code cleared a field, typing the old value back never reached the form.
 */

interface Field { get: () => string; set: (value: string) => void }
type Props = InputHTMLAttributes<HTMLInputElement>;

let active: { root: Root; host: HTMLDivElement } | null = null;
let field: Field;

afterEach(() => {
  active?.root.unmount();
  active?.host.remove();
  active = null;
});

function useControlled() {
  const [value, setValue] = useState('');
  field = { get: () => value, set: (next) => flushSync(() => setValue(next)) };
  return { value, onChange: (event: ChangeEvent<HTMLInputElement>) => setValue(event.target.value) };
}

function useRHF() {
  const form = useForm({ defaultValues: { a: '' } });
  field = { get: () => form.getValues('a'), set: (value) => form.setValue('a', value) };
  return form;
}

const helpers: Record<string, () => Props> = {
  withMask: function useProps() {
    return { ...useControlled(), ref: withMask('integer') } as Props;
  },
  useMaskInput: function useProps() {
    return { ...useControlled(), ref: useMaskInput({ mask: 'integer' }) } as Props;
  },
  withTanStackFormMask: function useProps() {
    return withTanStackFormMask(useControlled(), 'integer') as Props;
  },
  withHookFormMask: function useProps() {
    return withHookFormMask(useRHF().register('a'), 'integer');
  },
  useHookFormMask: function useProps() {
    return useHookFormMask(useRHF().register)('a', 'integer');
  },
};

const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(() => resolve(null)); });

function mount(useProps: () => Props) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const Input = () => createElement('input', useProps());
  flushSync(() => root.render(createElement(Input)));
  active = { root, host };
  return host.querySelector('input') as HTMLInputElement;
}

describe.each(Object.entries(helpers))('typing a value back after code cleared it, %s', (_, useProps) => {
  it.each([['blurred', true], ['focused', false]])('reaches the form when cleared while %s', async (__, blur) => {
    const input = mount(useProps);
    await userEvent.click(input);
    await nextFrame();
    await userEvent.keyboard('5');
    if (blur) input.blur();
    field.set('');
    await nextFrame();
    expect(input.value).toBe('');

    input.focus();
    await nextFrame();
    await userEvent.keyboard('5');

    expect(input.value).toBe('5');
    expect(field.get()).toBe('5');
  });

  it('empties the form when the value is cut', async () => {
    const input = mount(useProps);
    await userEvent.click(input);
    await nextFrame();
    await userEvent.keyboard('5');
    await userEvent.keyboard('{Control>}ax{/Control}');
    await nextFrame();

    expect(input.value).toBe('');
    expect(field.get()).toBe('');
  });

  it('reaches the form when pasted', async () => {
    const input = mount(useProps);
    await userEvent.click(input);
    await nextFrame();
    await userEvent.keyboard('5');
    await userEvent.keyboard('{Control>}ac{/Control}');
    field.set('');
    await nextFrame();
    await userEvent.keyboard('{Control>}v{/Control}');
    await nextFrame();

    expect(input.value).toBe('5');
    expect(field.get()).toBe('5');
  });
});
