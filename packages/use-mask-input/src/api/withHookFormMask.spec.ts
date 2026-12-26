import inputmask from '../core/inputmask';
import {
  beforeEach,
  describe, expect, it, vi,
} from 'vitest';

import withHookFormMask from './withHookFormMask';

import type { RefCallback } from 'react';
import type { FieldValues } from 'react-hook-form';

import type { UseHookFormMaskReturn } from '../types';

vi.mock('../core/inputmask', () => ({
  default: vi.fn((options) => ({
    mask: vi.fn(),
    options,
  })),
}));

const createRegister = (
  overrides: Partial<UseHookFormMaskReturn<FieldValues>> = {},
): UseHookFormMaskReturn<FieldValues> => ({
  prevRef: vi.fn(),
  ref: vi.fn(),
  onChange: vi.fn(),
  onBlur: vi.fn(),
  name: 'phone',
  unmaskedValue: vi.fn(() => ''),
  isComplete: vi.fn(() => false),
  ...overrides,
});

describe('withHookFormMask', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns register object with masked ref', () => {
    const originalRef = vi.fn();
    const register = createRegister({ ref: originalRef });
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const result = withHookFormMask(register, '999-999');

    expect(result.ref).toBeDefined();
    expect(typeof result.ref).toBe('function');
    expect(result.onChange).toBe(register.onChange);
    expect(result.onBlur).toBe(register.onBlur);
    expect(result.name).toBe(register.name);
    expect(typeof result.unmaskedValue).toBe('function');
  });

  it('applies mask when ref is called', () => {
    const input = document.createElement('input');
    const originalRef = vi.fn();
    const register = createRegister({ ref: originalRef });
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const result = withHookFormMask(register, '999-999');
    result.ref?.(input);

    expect(maskFn).toHaveBeenCalled();
  });

  it('exposes the unmasked value from the masked input', () => {
    const input = document.createElement('input');
    const originalRef = vi.fn();
    const register = createRegister({ ref: originalRef });
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const result = withHookFormMask(register, '999-999');
    result.ref?.(input);

    input.inputmask = {
      unmaskedvalue: vi.fn(() => '2026-04-01'),
    } as any;

    expect(result.unmaskedValue()).toBe('2026-04-01');
  });

  it('calls the original ref', () => {
    const input = document.createElement('input');
    const originalRef = vi.fn();
    const register = createRegister({ ref: originalRef });
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const result = withHookFormMask(register, '999-999');
    result.ref?.(input);

    expect(originalRef).toHaveBeenCalled();
  });

  it('works with alias masks', () => {
    const input = document.createElement('input');
    const originalRef = vi.fn();
    const register = createRegister({ ref: originalRef, name: 'cpf' });
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const result = withHookFormMask(register, 'cpf');
    result.ref?.(input);

    expect(maskFn).toHaveBeenCalled();
  });

  it('works with custom options', () => {
    const input = document.createElement('input');
    const originalRef = vi.fn();
    const register = createRegister({ ref: originalRef });
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const result = withHookFormMask(register, '999-999', { placeholder: '_' });
    result.ref?.(input);

    expect(maskFn).toHaveBeenCalled();
  });

  it('handles null ref gracefully', () => {
    const register = createRegister({
      prevRef: null as unknown as RefCallback<HTMLElement | null>,
      ref: null as unknown as RefCallback<HTMLElement | null>,
    });

    const result = withHookFormMask(register, '999-999');
    expect(result.ref).toBeNull();
    expect(result.onChange).toBe(register.onChange);
    expect(result.onBlur).toBe(register.onBlur);
  });

  it('handles null input in ref callback', () => {
    const originalRef = vi.fn();
    const register = createRegister({ ref: originalRef });
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const result = withHookFormMask(register, '999-999');
    result.ref?.(null as unknown as HTMLElement);

    expect(maskFn).not.toHaveBeenCalled();
  });

  it('returns the same ref callback reference across multiple calls (stable identity)', () => {
    const originalRef = vi.fn();
    const register = createRegister({ ref: originalRef });

    const first = withHookFormMask(register, '999-999');
    const second = withHookFormMask(register, '999-999');

    expect(first.ref).toBe(second.ref);
  });

  it('returns different ref callbacks for different field/mask combinations', () => {
    const originalRef = vi.fn();
    const registerPhone = createRegister({ ref: originalRef, name: 'phone' });
    const registerCpf = createRegister({ ref: originalRef, name: 'cpf' });

    const phone = withHookFormMask(registerPhone, '999-999');
    const cpf = withHookFormMask(registerCpf, 'cpf');

    expect(phone.ref).not.toBe(cpf.ref);
  });

  it('returns a new ref callback when the original ref changes', () => {
    const ref1 = vi.fn();
    const ref2 = vi.fn();
    const register1 = createRegister({ prevRef: vi.fn(), ref: ref1 });
    const register2 = createRegister({ prevRef: vi.fn(), ref: ref2 });

    const result1 = withHookFormMask(register1, '999-999');
    const result2 = withHookFormMask(register2, '999-999');

    expect(result1.ref).not.toBe(result2.ref);
  });

  describe('re-attaching with a new ref, as register() causes on every render', () => {
    function setup() {
      const remove = vi.fn();
      const maskFn = vi.fn((element: any) => {
        Object.assign(element, {
          inputmask: { remove: () => { remove(); Object.assign(element, { inputmask: undefined }); } },
        });
      });
      vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);
      const render = (mask = '999-999') => withHookFormMask(createRegister({ ref: vi.fn() }), mask).ref;
      return { input: document.createElement('input'), maskFn, remove, render };
    }

    it('keeps the mask when the element comes straight back', async () => {
      const {
        input, maskFn, remove, render,
      } = setup();
      const first = render();
      first(input);
      const second = render();
      first(null);
      second(input);
      await Promise.resolve();

      expect(maskFn).toHaveBeenCalledTimes(1);
      expect(remove).not.toHaveBeenCalled();
    });

    it('re-applies when the mask changed', () => {
      const { input, maskFn, render } = setup();
      const first = render();
      first(input);
      const second = render('99-99');
      first(null);
      second(input);

      expect(maskFn).toHaveBeenCalledTimes(2);
    });

    it('removes the mask when the element does not come back', async () => {
      const { input, remove, render } = setup();
      const ref = render();
      ref(input);
      ref(null);
      await Promise.resolve();

      expect(remove).toHaveBeenCalledTimes(1);
    });
  });

  it('shows react-hook-form an existing value masked', () => {
    vi.mocked(inputmask).mockReturnValue({
      mask: (element: HTMLInputElement) => { Object.assign(element, { value: `<${element.value}>` }); },
    } as any);
    const input = document.createElement('input');
    input.value = '1';
    const seen: string[] = [];
    const register = createRegister({ ref: () => { seen.push(input.value); } });

    withHookFormMask(register, '9').ref(input);

    expect(seen).toEqual(['<1>']);
  });

  it('hands react-hook-form the unmasked value on submit with removeMaskOnSubmit', () => {
    vi.mocked(inputmask).mockReturnValue({ mask: vi.fn() } as any);
    const register = createRegister();
    const form = document.createElement('form');
    const input = form.appendChild(document.createElement('input'));

    withHookFormMask(register, '9', { removeMaskOnSubmit: true }).ref(input);
    form.dispatchEvent(new Event('submit'));

    expect(register.onChange).toHaveBeenCalledWith({ target: input, type: 'change' });
  });

  it('lets react-hook-form write the value before masking (#193)', () => {
    const calls: string[] = [];
    vi.mocked(inputmask).mockReturnValue({ mask: () => calls.push('mask') } as any);
    const register = createRegister({ ref: () => { calls.push('register'); } });

    withHookFormMask(register, '999-999').ref(document.createElement('input'));

    expect(calls).toEqual(['register', 'mask']);
  });
});
