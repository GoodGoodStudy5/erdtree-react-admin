import type { ReadableSliceStore, SliceMap } from './createSliceStore';

/** store 上读与订阅以外的成员, 即各 store 自己的动词 */
export type VerbsOf<T> = Omit<T, keyof ReadableSliceStore<SliceMap>>;

/** 两边键不相交时为 `unknown`, 否则把重名的键摆进类型里, 编译报错时一眼看得见撞了哪个 */
type Disjoint<X, Y> = [keyof X & keyof Y] extends [never] ? unknown : { 重名: keyof X & keyof Y };

/** 合并视图: 两边的片都能读能订阅, 两边的动词都在 */
export type MergedSliceStore<
  A extends SliceMap,
  B extends SliceMap,
  VA extends object,
  VB extends object,
> = ReadableSliceStore<A & B> & VA & VB;

/**
 * 把两个 store 合成一个视图, 读与订阅按片名分派给片的主人, 动词原样并入.
 *
 * 片名或动词重名是编译错误: 合并后只能留一个, 留哪个都是静默覆盖.
 * 类型参数要在调用点写全 —— 片的类型藏在泛型方法里, TS 推不出来, 推出来的是 `SliceMap`.
 * @param a - 一个 store
 * @param b - 另一个 store
 */
export function mergeSliceStores<
  A extends SliceMap,
  B extends SliceMap,
  VA extends object,
  VB extends object,
>(
  a: ReadableSliceStore<A> & VA,
  b: ReadableSliceStore<B> & VB & Disjoint<A, B> & Disjoint<VA, VB>,
): MergedSliceStore<A, B, VA, VB> {
  type S = A & B;
  const ownerOf = (slice: keyof S) =>
    (b.slices.includes(slice as keyof B) ? b : a) as unknown as ReadableSliceStore<S>;

  return {
    ...a,
    ...b,
    slices: [...a.slices, ...b.slices] as (keyof S)[],
    get: (slice) => ownerOf(slice).get(slice),
    subscribe: (slice, listener) => ownerOf(slice).subscribe(slice, listener),
  };
}
