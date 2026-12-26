import inputmask from '../core/inputmask';
import {
  beforeEach,
  describe, expect, it, vi,
} from 'vitest';

import withTanStackFormMask from './withTanStackFormMask';

import type { TanStackFormInputProps } from '../types';

vi.mock('../core/inputmask', () => ({
  default: vi.fn((options) => ({
    mask: vi.fn(),
    options,
  })),
}));

describe('withTanStackFormMask', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns masked input props with stable structure', () => {
    const inputProps: TanStackFormInputProps = {
      name: 'cpf',
      ref: vi.fn(),
      onBlur: vi.fn(),
      onChange: vi.fn(),
      value: '',
    };

    const result = withTanStackFormMask(inputProps, 'cpf');

    expect(typeof result.ref).toBe('function');
    expect(result.onBlur).toBe(inputProps.onBlur);
    expect(result.onChange).toBe(inputProps.onChange);
    expect(result.name).toBe('cpf');
  });

  it('applies mask when ref callback receives an input', () => {
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const input = document.createElement('input');
    const originalRef = vi.fn();
    const inputProps: TanStackFormInputProps = {
      name: 'phone',
      ref: originalRef,
      onBlur: vi.fn(),
      onChange: vi.fn(),
      value: '',
    };

    const result = withTanStackFormMask(inputProps, '(99) 99999-9999');
    result.ref(input);

    expect(maskFn).toHaveBeenCalled();
    expect(originalRef).toHaveBeenCalledWith(input);
  });

  it('keeps ref cache stable for same ref and mask', () => {
    const originalRef = vi.fn();
    const inputProps: TanStackFormInputProps = {
      name: 'cpf',
      ref: originalRef,
      onBlur: vi.fn(),
      onChange: vi.fn(),
      value: '',
    };

    const first = withTanStackFormMask(inputProps, 'cpf');
    const second = withTanStackFormMask(inputProps, 'cpf');

    expect(first.ref).toBe(second.ref);
  });

  it('returns different ref callbacks for different masks (cache key)', () => {
    const originalRef = vi.fn();
    const inputProps: TanStackFormInputProps = {
      name: 'doc',
      ref: originalRef,
      onBlur: vi.fn(),
      onChange: vi.fn(),
      value: '',
    };

    const first = withTanStackFormMask(inputProps, 'cpf');
    const second = withTanStackFormMask(inputProps, 'cnpj');

    expect(first.ref).not.toBe(second.ref);
  });

  it('exposes unmaskedValue() reading from the latest ref element', () => {
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const input = document.createElement('input');
    input.value = '12345';
    const inputProps: TanStackFormInputProps = {
      name: 'cpf',
      ref: vi.fn(),
      onBlur: vi.fn(),
      onChange: vi.fn(),
      value: '',
    };

    const result = withTanStackFormMask(inputProps, 'cpf') as any;
    result.ref(input);

    expect(typeof result.unmaskedValue).toBe('function');
    expect(result.unmaskedValue()).toBe('12345');
  });

  it('attaches the original ref as non-enumerable prevRef', () => {
    const originalRef = vi.fn();
    const inputProps: TanStackFormInputProps = {
      name: 'cpf',
      ref: originalRef,
      onBlur: vi.fn(),
      onChange: vi.fn(),
      value: '',
    };

    const result = withTanStackFormMask(inputProps, 'cpf') as any;

    expect(result.prevRef).toBe(originalRef);
    expect(Object.keys(result)).not.toContain('prevRef');
  });

  describe('when inputProps has no ref', () => {
    it('returns a ref callback that applies the mask without forwarding', () => {
      const maskFn = vi.fn();
      vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

      const input = document.createElement('input');
      const inputProps = {
        name: 'cpf',
        onBlur: vi.fn(),
        onChange: vi.fn(),
        value: '',
      } as unknown as TanStackFormInputProps;

      const result = withTanStackFormMask(inputProps, 'cpf');
      result.ref(input);

      expect(maskFn).toHaveBeenCalled();
      expect(typeof result.ref).toBe('function');
    });

    it('exposes unmaskedValue() that reads from the captured element', () => {
      vi.mocked(inputmask).mockReturnValue({ mask: vi.fn() } as any);

      const input = document.createElement('input');
      input.value = 'abc';
      const inputProps = {
        name: 'cpf',
        onBlur: vi.fn(),
        onChange: vi.fn(),
        value: '',
      } as unknown as TanStackFormInputProps;

      const result = withTanStackFormMask(inputProps, 'cpf') as any;
      result.ref(input);

      expect(result.unmaskedValue()).toBe('abc');
    });

    it('does not call applyMaskToElement when ref is invoked with null', () => {
      const maskFn = vi.fn();
      vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

      const inputProps = {
        name: 'cpf',
        onBlur: vi.fn(),
        onChange: vi.fn(),
        value: '',
      } as unknown as TanStackFormInputProps;

      const result = withTanStackFormMask(inputProps, 'cpf');
      result.ref(null);

      expect(maskFn).not.toHaveBeenCalled();
    });

    it('sets prevRef to the undefined original ref', () => {
      const inputProps = {
        name: 'cpf',
        onBlur: vi.fn(),
        onChange: vi.fn(),
        value: '',
      } as unknown as TanStackFormInputProps;

      const result = withTanStackFormMask(inputProps, 'cpf') as any;

      expect(result.prevRef).toBeUndefined();
      expect(Object.hasOwn(result, 'prevRef')).toBe(true);
    });
  });

  it.each([['with a ref', vi.fn()], ['without a ref', undefined]])('unmaskedValue() is empty before the input attaches, %s', (_, ref) => {
    expect(withTanStackFormMask({ ref }, 'cpf').unmaskedValue()).toBe('');
  });

  describe('re-attaching with the new ref of a re-render', () => {
    function setup() {
      const maskFn = vi.fn((element: any) => {
        Object.assign(element, {
          inputmask: { remove: () => { Object.assign(element, { inputmask: undefined }); } },
        });
      });
      vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);
      const onChange = vi.fn();
      const render = (mask = '999-999', options?: { removeMaskOnSubmit: boolean }) => (
        withTanStackFormMask({ name: 'a', value: '1', onChange }, mask, options).ref
      );
      const input = document.createElement('input');
      input.value = '1';
      return {
        input, maskFn, onChange, render,
      };
    }

    it('keeps the mask when the same field renders again', async () => {
      const { input, maskFn, render } = setup();
      const first = render();
      first(input);
      const second = render();
      first(null);
      second(input);
      await Promise.resolve();

      expect(maskFn).toHaveBeenCalledTimes(1);
      expect(input.inputmask).toBeDefined();
    });

    it('removes the mask when the element does not come back, keeping what was written', async () => {
      const { input, render } = setup();
      const ref = render();
      ref(input);
      ref(null);
      input.value = 'other field';
      await Promise.resolve();

      expect(input.inputmask).toBeUndefined();
      expect(input.value).toBe('other field');
    });

    it('re-applies when the mask changed, keeping what was written', () => {
      const { input, maskFn, render } = setup();
      const first = render();
      first(input);
      const second = render('99-99');
      first(null);
      input.value = 'other field';
      second(input);

      expect(maskFn).toHaveBeenCalledTimes(2);
      expect(input.value).toBe('other field');
    });

    it('lets go of `value` between detach and re-attach, then takes it back', () => {
      const { input, maskFn, render } = setup();
      const intercepted: string[] = [];
      const ref = render();
      ref(input);
      const accessor = { get: () => 'raw', set: (value: string) => { intercepted.push(value); }, configurable: true };
      Object.defineProperty(input, 'value', accessor);
      const second = render();
      ref(null);
      input.value = 'raw';
      expect(intercepted).toEqual([]);

      second(input);
      expect(maskFn).toHaveBeenCalledTimes(1);
      expect(intercepted).toEqual([]);

      ref(null);
      second(null);
      input.value = 'new';
      render()(input);
      expect(intercepted).toEqual(['new']);
    });

    it('gives the submit-time onChange an event that handlers can use as usual', () => {
      const { input } = setup();
      const form = document.createElement('form');
      form.appendChild(input);
      const seen: string[] = [];
      const onChange: TanStackFormInputProps['onChange'] = (event) => {
        event.preventDefault();
        event.persist();
        seen.push(event.target.value);
      };
      withTanStackFormMask({ onChange }, '9', { removeMaskOnSubmit: true }).ref(input);
      form.dispatchEvent(new Event('submit'));

      expect(seen).toEqual(['1']);
    });

    it('uses the latest onChange when a stable ref outlives the render', () => {
      const { input } = setup();
      const form = document.createElement('form');
      form.appendChild(input);
      const [ref, stale, latest] = [vi.fn(), vi.fn(), vi.fn()];
      const options = { removeMaskOnSubmit: true };
      withTanStackFormMask({ name: 'a', ref, onChange: stale }, '9', options).ref(input);
      withTanStackFormMask({ name: 'a', ref, onChange: latest }, '9', options);
      form.dispatchEvent(new Event('submit'));

      expect(stale).not.toHaveBeenCalled();
      expect(latest).toHaveBeenCalledTimes(1);
    });

    it('hands the form the unmasked value on submit with removeMaskOnSubmit', () => {
      const { input, onChange, render } = setup();
      const form = document.createElement('form');
      form.appendChild(input);
      const ref = render('999-999', { removeMaskOnSubmit: true });
      ref(input);
      form.dispatchEvent(new Event('submit'));
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ target: input }));

      ref(null);
      form.dispatchEvent(new Event('submit'));
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });
});
