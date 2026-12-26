import inputmask from './inputmask';
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';

import {
  applyMaskToElement, createMaskInstance, formatWithMask, isValidWithMask, needsRebuild,
  unformatWithMask, withLiveCallbacks,
} from './maskEngine';

type MaskInstance = ReturnType<typeof createMaskInstance>;

function stubMaskInstance(maskFn: ReturnType<typeof vi.fn>): MaskInstance {
  return { mask: maskFn } as unknown as MaskInstance;
}

vi.mock('./inputmask', () => {
  const mockInputmask = vi.fn((options) => ({
    mask: vi.fn(),
    options,
  }));
  return { default: Object.assign(mockInputmask, { format: vi.fn(), unmask: vi.fn(), isValid: vi.fn() }) };
});

describe('maskEngine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createMaskInstance', () => {
    it('creates mask instance with string mask', () => {
      const instance = createMaskInstance('999-999');
      expect(inputmask).toHaveBeenCalled();
      expect(instance).toBeDefined();
    });

    it('creates mask instance with alias', () => {
      const instance = createMaskInstance('cpf');
      expect(inputmask).toHaveBeenCalled();
      expect(instance).toBeDefined();
    });

    it('creates mask instance with options', () => {
      const instance = createMaskInstance('999-999', { placeholder: '_' });
      expect(inputmask).toHaveBeenCalled();
      expect(instance).toBeDefined();
    });

    it('creates mask instance with array mask', () => {
      const instance = createMaskInstance(['999-999', '9999-9999']);
      expect(inputmask).toHaveBeenCalled();
      expect(instance).toBeDefined();
    });
  });

  describe('applyMaskToElement', () => {
    it('applies mask to input element', () => {
      const input = document.createElement('input');
      const maskFn = vi.fn();
      vi.mocked(inputmask).mockImplementation(() => stubMaskInstance(maskFn));

      applyMaskToElement(input, '999-999');

      expect(maskFn).toHaveBeenCalledWith(input);
    });

    it('applies mask to textarea element', () => {
      const textarea = document.createElement('textarea');
      const maskFn = vi.fn();
      vi.mocked(inputmask).mockImplementation(() => stubMaskInstance(maskFn));

      applyMaskToElement(textarea, '999-999');

      expect(maskFn).toHaveBeenCalledWith(textarea);
    });

    it('finds and applies mask to input inside wrapper', () => {
      const wrapper = document.createElement('div');
      const input = document.createElement('input');
      wrapper.appendChild(input);
      const maskFn = vi.fn();
      vi.mocked(inputmask).mockImplementation(() => stubMaskInstance(maskFn));

      applyMaskToElement(wrapper, '999-999');

      expect(maskFn).toHaveBeenCalledWith(input);
    });

    it('applies mask to wrapper if no input found inside', () => {
      const wrapper = document.createElement('div');
      const maskFn = vi.fn();
      vi.mocked(inputmask).mockImplementation(() => stubMaskInstance(maskFn));

      applyMaskToElement(wrapper, '999-999');

      expect(maskFn).toHaveBeenCalledWith(wrapper);
    });

    it('does nothing if element is null', () => {
      const maskFn = vi.fn();
      vi.mocked(inputmask).mockImplementation(() => stubMaskInstance(maskFn));

      applyMaskToElement(null as unknown as HTMLElement, '999-999');

      expect(maskFn).not.toHaveBeenCalled();
    });

    it('applies mask with custom options', () => {
      const input = document.createElement('input');
      const maskFn = vi.fn();
      vi.mocked(inputmask).mockImplementation(() => stubMaskInstance(maskFn));

      applyMaskToElement(input, '999-999', { placeholder: '_' });

      expect(maskFn).toHaveBeenCalledWith(input);
    });
  });

  describe('formatWithMask', () => {
    it('formats a raw value using the given mask', () => {
      const formatFn = vi.fn().mockReturnValue('999-999');
      vi.mocked(inputmask).format = formatFn;

      const result = formatWithMask('999999', '999-999');

      expect(formatFn).toHaveBeenCalledWith('999999', expect.objectContaining({ mask: '999-999' }));
      expect(result).toBe('999-999');
    });

    it('formats a raw value using an alias', () => {
      const formatFn = vi.fn().mockReturnValue('123.456.789-00');
      vi.mocked(inputmask).format = formatFn;

      const result = formatWithMask('12345678900', 'cpf');

      expect(formatFn).toHaveBeenCalledWith(
        '12345678900',
        expect.objectContaining({ mask: '999.999.999-99' }),
      );
      expect(result).toBe('123.456.789-00');
    });

    it('formats a raw value with custom options', () => {
      const formatFn = vi.fn().mockReturnValue('999-999');
      vi.mocked(inputmask).format = formatFn;

      formatWithMask('999999', '999-999', { placeholder: '_' });

      expect(formatFn).toHaveBeenCalledWith(
        '999999',
        expect.objectContaining({ mask: '999-999', placeholder: '_' }),
      );
    });
  });

  describe('isValidWithMask', () => {
    it('formats first, then hands the masked string to Inputmask.isValid', () => {
      const isValidFn = vi.fn().mockReturnValue(true);
      vi.mocked(inputmask).format = vi.fn().mockReturnValue('123.456.789-00');
      vi.mocked(inputmask).isValid = isValidFn;

      expect(isValidWithMask('12345678900', 'cpf')).toBe(true);
      expect(isValidFn).toHaveBeenCalledWith(
        '123.456.789-00',
        expect.objectContaining({ mask: '999.999.999-99' }),
      );
    });

    it('rejects a non-empty value the engine formats to nothing', () => {
      vi.mocked(inputmask).format = vi.fn().mockReturnValue('');
      const isValidFn = vi.fn().mockReturnValue(true);
      vi.mocked(inputmask).isValid = isValidFn;

      expect(isValidWithMask('abc', 'numeric')).toBe(false);
      expect(isValidFn).not.toHaveBeenCalled();
    });

    it('coerces a non-boolean engine result to false', () => {
      vi.mocked(inputmask).format = vi.fn().mockReturnValue('12');
      vi.mocked(inputmask).isValid = vi.fn().mockReturnValue(undefined);
      expect(isValidWithMask('12', 'cpf')).toBe(false);
    });
  });

  describe('unformatWithMask', () => {
    it('unformats a masked value using the given mask', () => {
      const unmaskFn = vi.fn().mockReturnValue('999999');
      vi.mocked(inputmask).unmask = unmaskFn;

      const result = unformatWithMask('999-999', '999-999');

      expect(unmaskFn).toHaveBeenCalledWith('999-999', expect.objectContaining({ mask: '999-999' }));
      expect(result).toBe('999999');
    });

    it('unformats a masked value using an alias', () => {
      const unmaskFn = vi.fn().mockReturnValue('12345678900');
      vi.mocked(inputmask).unmask = unmaskFn;

      const result = unformatWithMask('123.456.789-00', 'cpf');

      expect(unmaskFn).toHaveBeenCalledWith(
        '123.456.789-00',
        expect.objectContaining({ mask: '999.999.999-99' }),
      );
      expect(result).toBe('12345678900');
    });
  });

  describe('keeping React up to date', () => {
    function setup(known: string) {
      const input = document.createElement('input');
      const tracker = {
        known,
        getValue: () => tracker.known,
        setValue: (value: string) => { tracker.known = value; },
      };
      Object.assign(input, { _valueTracker: tracker });
      const onChange = vi.fn();
      input.addEventListener('change', onChange);
      applyMaskToElement(input, '9');
      const send = (...types: string[]) => types.forEach((type) => input.dispatchEvent(new Event(type)));
      return {
        input, tracker, onChange, send,
      };
    }

    it('makes React take the next event when it missed a value written by code', () => {
      const { input, tracker, send } = setup('5');
      input.value = '';
      send('beforeinput');
      expect(tracker.known).not.toBe('');
      expect(tracker.known).not.toBe('5');
    });

    it('does nothing when React knows the value', () => {
      const { input, tracker, send } = setup('5');
      input.value = '5';
      send('beforeinput');
      expect(tracker.known).toBe('5');
    });

    it('reports a value that changed after the last input event, on blur', () => {
      const { input, onChange, send } = setup('5');
      input.value = '5';
      send('input');
      input.value = '';
      send('focusout');
      expect(onChange).toHaveBeenCalledTimes(1);

      send('focusout');
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('stays quiet on blur when nothing was edited', () => {
      const { input, onChange, send } = setup('raw');
      input.value = 'masked';
      send('keydown', 'focusout');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('leaves an input React does not track alone', () => {
      const input = document.createElement('input');
      applyMaskToElement(input, '9');
      const onChange = vi.fn();
      input.addEventListener('change', onChange);
      ['beforeinput', 'input'].forEach((type) => input.dispatchEvent(new Event(type)));
      input.value = 'changed on blur';
      input.dispatchEvent(new Event('focusout'));
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('needsRebuild', () => {
    it.each<[string, object | undefined, object | undefined, boolean]>([
      ['nothing', undefined, undefined, false],
      ['equal nested values', { definitions: { x: { validator: '[0-9]' } } }, { definitions: { x: { validator: '[0-9]' } } }, false],
      ['a nested value', { definitions: { x: { validator: '[0-9]' } } }, { definitions: { x: { validator: '[a-z]' } } }, true],
      ['a new function', { oncomplete: () => 1 }, { oncomplete: () => 2 }, false],
      ['a function that appears', {}, { oncomplete: () => 1 }, true],
      ['a primitive', { placeholder: '_' }, { placeholder: '#' }, true],
      ['an equal pattern', { regex: /a/ }, { regex: /a/ }, false],
      ['a different pattern', { regex: /a/ }, { regex: /b/ }, true],
      ['form rules only', { required: 'x', disabled: true }, { required: 'y' }, false],
    ])('compares %s', (_, previous, next, expected) => {
      expect(needsRebuild(previous, next)).toBe(expected);
    });
  });

  describe('withLiveCallbacks', () => {
    it('runs the latest callback with the same `this` and arguments', () => {
      const first = vi.fn();
      const second = vi.fn(function latest(this: unknown) { return this; });
      let current: object | undefined = { oncomplete: first, placeholder: '_' };
      const live = withLiveCallbacks(current, () => current) as unknown as {
        oncomplete: (value: number) => unknown;
        placeholder: string;
      };
      current = { oncomplete: second };

      expect(live.placeholder).toBe('_');
      expect(live.oncomplete(1)).toBe(live);
      expect(second).toHaveBeenCalledWith(1);
      expect(first).not.toHaveBeenCalled();

      current = undefined;
      live.oncomplete(2);
      expect(first).toHaveBeenCalledWith(2);
    });
  });
});
