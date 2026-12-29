import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { canInstallOnOpen, canStartPull, useAppUpdate } from '../useAppUpdate';

const touchOn = (selector: string, touches = 1) =>
  ({
    target: document.querySelector(selector),
    touches: { length: touches },
    defaultPrevented: false,
  }) as unknown as TouchEvent;

afterEach(() => {
  document.body.innerHTML = '';
});

describe('canStartPull', () => {
  it('allows a pull on the plain page with one finger', () => {
    document.body.innerHTML = '<main><p>Hitmaker</p></main>';
    expect(canStartPull(touchOn('p'))).toBe(true);
    expect(canStartPull(touchOn('p', 2))).toBe(false);
  });

  it('never reloads the app while a control or sheet is being dragged', () => {
    document.body.innerHTML =
      '<div role="slider"><i></i></div><div role="dialog"><b></b></div><input type="range" />';
    expect(canStartPull(touchOn('i'))).toBe(false);
    expect(canStartPull(touchOn('b'))).toBe(false);
    expect(canStartPull(touchOn('input'))).toBe(false);
  });

  it('leaves a scrolled list alone', () => {
    document.body.innerHTML = '<ul><li></li></ul>';
    document.querySelector('ul')!.scrollTop = 40;
    expect(canStartPull(touchOn('li'))).toBe(false);
  });
});

describe('canInstallOnOpen', () => {
  it('leaves links that carry something alone', () => {
    expect(canInstallOnOpen({ search: '', hash: '' })).toBe(true);
    expect(canInstallOnOpen({ search: '?tempo=90&play=true', hash: '' })).toBe(false);
    expect(canInstallOnOpen({ search: '', hash: '#type=recovery' })).toBe(false);
  });
});

describe('useAppUpdate', () => {
  const announceUpdate = () =>
    act(() => {
      window.dispatchEvent(new CustomEvent('swUpdateAvailable', { detail: {} }));
    });

  it('waits until the click has stopped', () => {
    const { result, rerender } = renderHook(({ isBusy }) => useAppUpdate(isBusy), {
      initialProps: { isBusy: true },
    });
    announceUpdate();
    expect(result.current.isUpdateOffered).toBe(false);
    rerender({ isBusy: false });
    expect(result.current.isUpdateOffered).toBe(true);
  });

  it('comes back after it was put away, on the next return to the app', () => {
    const { result } = renderHook(() => useAppUpdate(false));
    announceUpdate();
    act(() => result.current.putAwayUpdate());
    expect(result.current.isUpdateOffered).toBe(false);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current.isUpdateOffered).toBe(true);
  });
});
