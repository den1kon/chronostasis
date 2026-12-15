// @vitest-environment jsdom
import {afterEach, describe, expect, it} from 'vitest';
import {returnFocus} from './focus-return';

afterEach(() => {
  document.body.innerHTML = '';
});

function button() {
  const element = document.createElement('button');
  document.body.append(element);
  return element;
}

describe('returnFocus', () => {
  it('focuses quietly after a pointer interaction until the element is left', () => {
    const target = button();
    const other = button();
    document.dispatchEvent(new Event('pointerdown'));
    returnFocus(target);
    expect(document.activeElement).toBe(target);
    expect(target.hasAttribute('data-quiet-focus')).toBe(true);
    other.focus();
    expect(target.hasAttribute('data-quiet-focus')).toBe(false);
  });

  it('keeps the focus ring after a keyboard interaction', () => {
    const target = button();
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
    returnFocus(target);
    expect(document.activeElement).toBe(target);
    expect(target.hasAttribute('data-quiet-focus')).toBe(false);
  });

  it('ignores a missing element', () => {
    expect(() => {
      returnFocus(null);
    }).not.toThrow();
  });
});
