import type { RefObject } from 'react';
import type { ReadableSliceStore, SliceMap } from './createSliceStore';
import { useEffect } from 'react';
import { useEvent } from '@south/components';

/**
 * 从外部监听 store 的一片, 监听本身不触发渲染.
 *
 * 与 `useSlice` 成对: `useSlice` 管渲染, 这里管监听. 要渲染就在 listener 里 setState ——
 * 同值的 setState 被 React 跳过, 所以不另设 selector.
 * 订阅时不先回调一次: 调用方的初值与 store 的初态由调用方自己对齐.
 * @param ref - 挂着 store 的 ref, 如 SearchTable / BaseTable 的 ref
 * @param slice - 要监听的片
 * @param listener - 该片变了之后的回调, 每次读到的都是最新闭包
 */
export function useSliceWatch<S extends SliceMap, K extends keyof S>(
  // 只要 subscribe: 合并视图的 slices 比单片宽, 要整个只读口就收不进来
  ref: RefObject<Pick<ReadableSliceStore<S>, 'subscribe'> | null>,
  slice: K,
  listener: (value: S[K]) => void,
) {
  const onChange = useEvent(listener);

  // ref 在 commit 之后才挂好, 所以只能在 effect 里取
  useEffect(() => ref.current?.subscribe(slice, onChange), [ref, slice, onChange]);
}
