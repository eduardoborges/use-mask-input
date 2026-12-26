import inputmask from '../core/inputmask';
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';

import withMask from './withMask';

vi.mock('../core/inputmask', () => ({
  default: vi.fn((options) => ({
    mask: vi.fn(),
    options,
  })),
}));

vi.mock('../utils/isServer', () => ({
  default: false,
}));

// Like the engine, leave a fresh instance on the element per apply.
function attachTwice(
  first: Parameters<typeof withMask>,
  second: Parameters<typeof withMask>,
  between: (input: HTMLInputElement) => void = () => {},
) {
  const maskFn = vi.fn((element: any) => { Object.assign(element, { inputmask: {} }); });
  vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);
  const input = document.createElement('input');

  withMask(...first)(input);
  between(input);
  withMask(...second)(input);
  return maskFn;
}

describe('withMask', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns a function', () => {
    const result = withMask('999-999');
    expect(typeof result).toBe('function');
    expect(typeof result.unmaskedValue).toBe('function');
  });

  it('applies mask to input element', () => {
    const input = document.createElement('input');
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const refCallback = withMask('999-999');
    refCallback(input);

    expect(maskFn).toHaveBeenCalledWith(input);
  });

  it('exposes the unmasked value from the masked input', () => {
    const input = document.createElement('input');
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const refCallback = withMask('999-999');
    refCallback(input);

    input.inputmask = {
      unmaskedvalue: vi.fn(() => '2026-04-01'),
    } as any;

    expect(refCallback.unmaskedValue()).toBe('2026-04-01');
  });

  it('does nothing if input is null', () => {
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const refCallback = withMask('999-999');
    refCallback(null);

    expect(maskFn).not.toHaveBeenCalled();
  });

  it('does nothing if mask is null', () => {
    const input = document.createElement('input');
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const refCallback = withMask(null);
    refCallback(input);

    expect(maskFn).not.toHaveBeenCalled();
  });

  it('applies mask with custom options', () => {
    const input = document.createElement('input');
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const refCallback = withMask('999-999', { placeholder: '_' });
    refCallback(input);

    expect(maskFn).toHaveBeenCalledWith(input);
  });

  it('works with alias masks', () => {
    const input = document.createElement('input');
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const refCallback = withMask('cpf');
    refCallback(input);

    expect(maskFn).toHaveBeenCalledWith(input);
  });

  it('works with array masks', () => {
    const input = document.createElement('input');
    const maskFn = vi.fn();
    vi.mocked(inputmask).mockReturnValue({ mask: maskFn } as any);

    const refCallback = withMask(['999-999', '9999-9999']);
    refCallback(input);

    expect(maskFn).toHaveBeenCalledWith(input);
  });

  it.each([['999-999'], [['999-999', '9999-9999']]])('returns a callback per call for the same mask %j', (mask) => {
    expect(withMask(mask)).not.toBe(withMask(mask));
  });

  it('returns different callbacks for different masks', () => {
    const phone = withMask('999-999');
    const cpf = withMask('cpf');

    expect(phone).not.toBe(cpf);
  });

  it('always returns a new callback when options are provided', () => {
    const first = withMask('999-999', { placeholder: '_' });
    const second = withMask('999-999', { placeholder: '_' });

    expect(first).not.toBe(second);
  });

  describe('re-attaching to an element that is already masked', () => {
    it.each<[string, Parameters<typeof withMask>]>([
      ['mask', ['cpf']],
      ['mask and options', ['cpf', { placeholder: '_' }]],
    ])('skips the apply for the same %s', (_, [mask, options]) => {
      const maskFn = attachTwice([mask, options], [mask, options && { ...options }]);
      expect(maskFn).toHaveBeenCalledTimes(1);
    });

    it('re-applies when the mask changes', () => {
      expect(attachTwice(['cpf'], ['cep'])).toHaveBeenCalledTimes(2);
    });

    it('re-applies when the options change', () => {
      const maskFn = attachTwice(['cpf', { placeholder: '_' }], ['cpf', { placeholder: '#' }]);
      expect(maskFn).toHaveBeenCalledTimes(2);
    });

    it('re-applies when the mask was removed or replaced in between', () => {
      const removed = attachTwice(['cpf'], ['cpf'], (input) => { Object.assign(input, { inputmask: undefined }); });
      expect(removed).toHaveBeenCalledTimes(2);

      const replaced = attachTwice(['cpf'], ['cpf'], (input) => { Object.assign(input, { inputmask: {} }); });
      expect(replaced).toHaveBeenCalledTimes(2);
    });
  });
});
