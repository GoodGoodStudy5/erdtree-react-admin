import { describe, expect, it, vi } from 'vitest';
import { createSliceStore } from '../createSliceStore';
import { mergeSliceStores } from '../mergeSliceStores';

type A = { a: number };
type B = { b: string };

function make() {
  const left = createSliceStore<A>({ a: { initial: 1 } });
  const right = createSliceStore<B>({ b: { initial: 'x' } });
  const base = {
    slices: left.slices,
    get: left.get,
    subscribe: left.subscribe,
    bump: () => left.set('a', (n) => n + 1),
  };
  const extra = {
    slices: right.slices,
    get: right.get,
    subscribe: right.subscribe,
    rename: (v: string) => right.set('b', () => v),
  };
  const merged = mergeSliceStores<A, B, { bump: () => void }, { rename: (v: string) => void }>(
    base,
    extra,
  );
  return { merged };
}

describe('mergeSliceStores', () => {
  it('读按片分派给主人', () => {
    const { merged } = make();

    expect(merged.slices).toEqual(['a', 'b']);
    expect(merged.get('a')).toBe(1);
    expect(merged.get('b')).toBe('x');
  });

  it('订阅按片分派, 动词原样透传', () => {
    const { merged } = make();
    const onA = vi.fn();
    const onB = vi.fn();
    merged.subscribe('a', onA);
    const off = merged.subscribe('b', onB);

    merged.bump();
    merged.rename('y');
    off();
    merged.rename('z');

    expect(onA).toHaveBeenCalledWith(2);
    expect(onB).toHaveBeenCalledTimes(1);
    expect(onB).toHaveBeenCalledWith('y');
    expect(merged.get('b')).toBe('z');
  });
});
