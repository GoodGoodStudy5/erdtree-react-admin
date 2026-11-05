import type { Key } from 'react';
import type { ReadableSliceStore } from '../../SliceStore';
import { createSliceStore } from '../../SliceStore';

/** 表格内部状态. 以后列显隐, 列宽这类表格自己的状态也进这里, 外部一律用 `useSliceWatch` 监听 */
export type TableState = {
  /** 选中行的 key, 顺序即勾选先后 */
  selection: Key[];
};

/**
 * 表格内部状态管理器, 归 BaseTable.
 *
 * 程序改勾选 (`setSelection` / `clearSelection`) 不回调 `rowSelection.onChange`: 那只在用户点勾选框时回调, 与 antd 同.
 */
export interface TableStore extends ReadableSliceStore<TableState> {
  /** 换掉整份勾选 */
  setSelection: (keys: Key[]) => void;
  /** 清空勾选 */
  clearSelection: () => void;
}

const EMPTY: Key[] = [];

/** 造一个表格内部状态管理器 */
export function createTableStore(): TableStore {
  const slices = createSliceStore<TableState>({ selection: { initial: EMPTY } });

  return {
    slices: slices.slices,
    get: slices.get,
    subscribe: slices.subscribe,
    setSelection: (keys) => slices.set('selection', () => keys),
    // 已空时原样返回: 通用层按引用判变没变, 换一个新的空数组会凭空通知一次
    clearSelection: () => slices.set('selection', (keys) => (keys.length ? EMPTY : keys)),
  };
}
