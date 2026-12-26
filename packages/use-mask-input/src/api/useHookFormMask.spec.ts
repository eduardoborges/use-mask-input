import { act, renderHook } from '@testing-library/react';
import inputmask from '../core/inputmask';
import {
  beforeEach,
  describe, expect, it, vi,
} from 'vitest';

import useHookFormMask from './useHookFormMask';

import type { FieldValues, UseFormRegister } from 'react-hook-form';

vi.mock('../core/inputmask', () => ({
  default: vi.fn((options) => ({
    mask: vi.fn(),
    options,
  })),
}));

function makeRegisterFn(name = 'test') {
  return vi.fn(() => ({
    ref: vi.fn(),
    prevRef: vi.fn(),
    onChange: vi.fn(),
    onBlur: vi.fn(),
    name,
  }));
}

describe('useHookFormMask', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns a function', () => {
    const registerFn = makeRegisterFn();
    const { result } = renderHook(
      () => useHookFormMask(registerFn as UseFormRegister<FieldValues>),
    );
    expect(typeof result.current).toBe('function');
  });

  it('registers field with mask', () => {
    const input = document.createElement('input');
    const refCallback = vi.fn();
    const registerFn = vi.fn(() => ({
      ref: refCallback,
      prevRef: vi.fn(),
      onChange: vi.fn(),
      onBlur: vi.fn(),
      name: 'phone',
    }));
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const { result } = renderHook(
      () => useHookFormMask(registerFn as UseFormRegister<FieldValues>),
    );
    const registration = result.current('phone', '999-999');

    expect(registerFn).toHaveBeenCalledWith('phone', undefined);
    expect(registration.ref).toBeDefined();
    expect(typeof registration.ref).toBe('function');

    registration.ref?.(input);

    expect(maskFn).toHaveBeenCalled();
  });

  it('calls the RHF ref before applying the mask so predefined values sync (#193)', () => {
    const input = document.createElement('input');
    const order: string[] = [];
    const refCallback = vi.fn(() => order.push('rhf-ref'));
    const registerFn = vi.fn(() => ({
      ref: refCallback,
      prevRef: vi.fn(),
      onChange: vi.fn(),
      onBlur: vi.fn(),
      name: 'phone',
    }));
    const maskFn = vi.fn(() => order.push('mask'));
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const { result } = renderHook(
      () => useHookFormMask(registerFn as UseFormRegister<FieldValues>),
    );
    const registration = result.current('phone', '999-999');

    registration.ref?.(input);

    // RHF writes the field's predefined value onto the element first; masking
    // afterwards seeds Inputmask with that value and keeps its buffer in sync.
    expect(order).toEqual(['rhf-ref', 'mask']);
    expect(refCallback).toHaveBeenCalledWith(input);
  });

  it('returns void from the ref callback on mount and detach (React 19 cleanup contract)', () => {
    // React 19 treats a ref callback's return value as a cleanup function, so
    // the composed RHF + mask ref must never leak the resolved element or null.
    const input = document.createElement('input');
    const registerFn = vi.fn(() => ({
      // RHF's own ref callback returns void; the composed one must too.
      ref: vi.fn(() => input),
      prevRef: vi.fn(),
      onChange: vi.fn(),
      onBlur: vi.fn(),
      name: 'phone',
    }));
    vi.mocked(inputmask).mockReturnValue({ mask: vi.fn() } as any);

    const { result } = renderHook(
      () => useHookFormMask(registerFn as UseFormRegister<FieldValues>),
    );
    const registration = result.current('phone', '999-999');

    expect(registration.ref?.(input)).toBeUndefined();
    expect(registration.ref?.(null)).toBeUndefined();
  });

  it('returns void from the ref callback when RHF provides no ref', () => {
    const input = document.createElement('input');
    const registerFn = vi.fn(() => ({
      ref: undefined,
      prevRef: vi.fn(),
      onChange: vi.fn(),
      onBlur: vi.fn(),
      name: 'phone',
    }));
    vi.mocked(inputmask).mockReturnValue({ mask: vi.fn() } as any);

    const { result } = renderHook(
      () => useHookFormMask(registerFn as unknown as UseFormRegister<FieldValues>),
    );
    const registration = result.current('phone', '999-999');

    expect(registration.ref?.(input)).toBeUndefined();
    expect(registration.ref?.(null)).toBeUndefined();
  });

  it('merges register options with mask options', () => {
    const registerFn = makeRegisterFn('phone');
    vi.mocked(inputmask).mockReturnValue({ mask: vi.fn() } as any);

    const { result } = renderHook(
      () => useHookFormMask(registerFn as UseFormRegister<FieldValues>),
    );
    result.current('phone', '999-999', { required: true });

    expect(registerFn).toHaveBeenCalledWith('phone', { required: true });
  });

  it('works with alias masks', () => {
    const registerFn = makeRegisterFn('cpf');
    vi.mocked(inputmask).mockReturnValue({ mask: vi.fn() } as any);

    const { result } = renderHook(
      () => useHookFormMask(registerFn as UseFormRegister<FieldValues>),
    );
    const registration = result.current('cpf', 'cpf');

    expect(registration.ref).toBeDefined();
  });

  it('works with array masks', () => {
    const registerFn = makeRegisterFn('phone');
    vi.mocked(inputmask).mockReturnValue({ mask: vi.fn() } as any);

    const { result } = renderHook(
      () => useHookFormMask(registerFn as UseFormRegister<FieldValues>),
    );
    const registration = result.current('phone', ['999-999', '9999-9999']);

    expect(registration.ref).toBeDefined();
  });

  it('preserves all register return properties', () => {
    const onChange = vi.fn();
    const onBlur = vi.fn();
    const registerFn = vi.fn(() => ({
      ref: vi.fn(),
      prevRef: vi.fn(),
      onChange,
      onBlur,
      name: 'phone',
    }));

    const { result } = renderHook(
      () => useHookFormMask(registerFn as UseFormRegister<FieldValues>),
    );
    const registration = result.current('phone', '999-999');

    expect(registration.onChange).toBe(onChange);
    expect(registration.onBlur).toBe(onBlur);
    expect(registration.name).toBe('phone');
  });

  it('handles null ref from register', () => {
    const registerFn = vi.fn(() => ({
      ref: undefined,
      prevRef: vi.fn(),
      onChange: vi.fn(),
      onBlur: vi.fn(),
      name: 'phone',
    }));

    const { result } = renderHook(
      () => useHookFormMask(registerFn as unknown as UseFormRegister<FieldValues>),
    );
    const registration = result.current('phone', '999-999');

    expect(registration.ref).toBeDefined();
  });

  it('returns the same ref callback reference across multiple calls (stable identity)', () => {
    const registerFn = makeRegisterFn('phone');

    const { result } = renderHook(
      () => useHookFormMask(registerFn as UseFormRegister<FieldValues>),
    );

    const first = result.current('phone', '999-999');
    const second = result.current('phone', '999-999');

    expect(first.ref).toBe(second.ref);
  });

  it('returns different ref callbacks for different field/mask combinations', () => {
    const registerFn = vi.fn((name: string) => ({
      ref: vi.fn(),
      prevRef: vi.fn(),
      onChange: vi.fn(),
      onBlur: vi.fn(),
      name,
    }));

    const { result } = renderHook(
      () => useHookFormMask(registerFn as unknown as UseFormRegister<FieldValues>),
    );

    const phone = result.current('phone', '999-999');
    const cpf = result.current('cpf', 'cpf');

    expect(phone.ref).not.toBe(cpf.ref);
  });

  it('invalidates the ref cache when registerFn changes (rerender with new registerFn)', () => {
    const registerFn1 = makeRegisterFn('phone');
    const registerFn2 = makeRegisterFn('phone');

    const { result, rerender } = renderHook(
      ({ fn }) => useHookFormMask(fn as UseFormRegister<FieldValues>),
      { initialProps: { fn: registerFn1 } },
    );

    const refBefore = result.current('phone', '999-999').ref;

    rerender({ fn: registerFn2 });

    const refAfter = result.current('phone', '999-999').ref;

    expect(refBefore).not.toBe(refAfter);
  });

  it('calls the latest RHF ref with the element after re-render (reset() regression)', async () => {
    // Simulate react-hook-form's reset() behaviour: it clears _fields and
    // returns a brand-new ref callback from register() on the next render.
    // The cached stable ref must still forward to the new RHF ref so that
    // RHF's internal T()/Z() logic can sync the DOM value to the reset value.
    const input = document.createElement('input');
    const refFn1 = vi.fn();
    const refFn2 = vi.fn(); // "new" ref returned after reset()

    const makeRegisterReturn = (ref: ReturnType<typeof vi.fn>) => ({
      ref,
      prevRef: vi.fn(),
      onChange: vi.fn(),
      onBlur: vi.fn(),
      name: 'phone',
    });

    let currentRef = refFn1;
    const registerFn = vi.fn(() => makeRegisterReturn(currentRef));

    vi.mocked(inputmask).mockReturnValue({ mask: vi.fn() } as any);

    // Mimic a real component: the registration function is called on every
    // render (which is what triggers the queue-push logic for reset support).
    const { result, rerender } = renderHook(
      () => {
        const registerWithMask = useHookFormMask(registerFn as UseFormRegister<FieldValues>);
        return registerWithMask('phone', '999-999');
      },
    );

    // Mount the element – stable cached ref is called once
    result.current.ref?.(input);
    expect(refFn1).toHaveBeenCalledWith(input);

    // Simulate reset(): register() now returns a different ref (refFn2)
    currentRef = refFn2;

    await act(async () => {
      rerender();
    });

    // After the re-render + useLayoutEffect, the new RHF ref must have been
    // called with the stored element so RHF can re-register it and sync values.
    expect(refFn2).toHaveBeenCalledWith(input);
  });

  it('defines prevRef as a non-enumerable property', () => {
    const prevRef = vi.fn();
    const registerFn = vi.fn(() => ({
      ref: prevRef,
      prevRef: vi.fn(),
      onChange: vi.fn(),
      onBlur: vi.fn(),
      name: 'phone',
    }));

    const { result } = renderHook(
      () => useHookFormMask(registerFn as UseFormRegister<FieldValues>),
    );
    const registration = result.current('phone', '999-999');

    const descriptor = Object.getOwnPropertyDescriptor(registration, 'prevRef');
    expect(descriptor?.enumerable).toBe(false);
    expect((registration as unknown as { prevRef: typeof prevRef }).prevRef).toBe(prevRef);
  });

  describe('when options change between renders', () => {
    function setup(first: object, second: object) {
      vi.mocked(inputmask).mockReturnValue({ mask: vi.fn() } as any);
      const onChange = vi.fn();
      const register = vi.fn(() => ({ ref: vi.fn(), onChange, onBlur: vi.fn(), name: 'a' }));
      const form = document.createElement('form');
      const input = form.appendChild(document.createElement('input'));
      const { result, rerender } = renderHook(
        ({ options }) => useHookFormMask(register as unknown as UseFormRegister<FieldValues>)('a', '99', options),
        { initialProps: { options: first } },
      );
      result.current.ref(input);
      const applied = vi.mocked(inputmask).mock.calls.length;
      rerender({ options: second });
      return {
        form, input, onChange, ref: result.current.ref, applied,
      };
    }

    it('masks again with the new ones', () => {
      const { applied } = setup({ placeholder: '_' }, { placeholder: '#' });

      expect(inputmask).toHaveBeenCalledTimes(applied + 1);
      expect(inputmask).toHaveBeenLastCalledWith(expect.objectContaining({ placeholder: '#' }));
    });

    it('keeps the mask when only functions or form rules changed', () => {
      const { applied } = setup({ validate: () => true, required: 'a' }, { validate: () => false, required: 'b' });

      expect(inputmask).toHaveBeenCalledTimes(applied);
    });

    it('hands the form the raw value on submit with removeMaskOnSubmit', () => {
      const {
        form, input, onChange, ref,
      } = setup({}, { removeMaskOnSubmit: true });
      form.dispatchEvent(new Event('submit'));
      expect(onChange).toHaveBeenCalledWith({ target: input, type: 'change' });

      ref(null);
      form.dispatchEvent(new Event('submit'));
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });
});
