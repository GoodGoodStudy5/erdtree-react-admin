import type { Key } from 'react';
import type { CheckboxProps } from 'antd';
import type { RowSelectMethod, TableLocale, TableRowSelection } from 'antd/es/table/interface';
import type { SliceStore } from '../../SliceStore';
import type { TableStore } from './tableStore';

/** 当前页的行 (antd 排序, 筛选, 分页之后). 由 `PageProbe` 从 rc-table 接出来 */
export type PageStore = SliceStore<{ page: readonly object[] }>;

/** 一行勾选框的属性, 由 `getCheckboxProps` 给 */
export type CheckboxPropsOf = NonNullable<
  ReturnType<NonNullable<TableRowSelection<object>['getCheckboxProps']>>
>;

/**
 * 勾选列在一次配置下要用的全部东西.
 *
 * 配置 (rowSelection, 数据, rowKey) 换了就整份重造, 勾选列跟着重建; 勾选状态不在这里, 在 store 里 ——
 * 于是勾选变化不重建勾选列, 也就不惊动 rc-table.
 */
export interface SelectionModel {
  rowSelection: TableRowSelection<object>;
  store: TableStore;
  pageStore: PageStore;
  prefixCls: string;
  /** 数据带子行 (antd 的 expandType 'nest') */
  isTree: boolean;
  childrenColumnName: string;
  /** 受控: 显示以 `selectedRowKeys` 为准, 点击只回调不写 store */
  controlled: boolean;
  getRowKey: (record: object, index?: number) => Key;
  recordOf: (key: Key) => object | undefined;
  checkboxPropsOf: (key: Key) => CheckboxPropsOf;
  /** 上次单击的行在当前页可勾行里的下标, shift 连选的起点. 跨配置保留, 所以由 BaseTable 持有 */
  prevIndex: { current: number | null };
  /** 开了 preserveSelectedRowKeys 时, 已离开当前数据的选中行. 跨配置保留 */
  preserved: { current: Map<Key, object | undefined> };
  /** 表格的 dataSource, "全选所有" 取它 */
  data: readonly object[];
  /** selections 内置项的文案 */
  locale: Pick<TableLocale, 'selectionAll' | 'selectInvert' | 'selectNone'>;
  getPopupContainer?: (node: HTMLElement) => HTMLElement;
}

/** 把带子行的数据摊平, 顺序同 antd: 父行在前, 子行紧随 */
export function flatten(data: readonly object[], childrenColumnName: string, list: object[] = []) {
  for (const record of data) {
    list.push(record);
    const children = (record as Record<string, unknown>)[childrenColumnName];
    if (Array.isArray(children)) flatten(children as object[], childrenColumnName, list);
  }
  return list;
}

const keySets = new WeakMap<Key[], Set<Key>>();

/** 选中集合. 同一份 key 数组只建一次 Set: 每行的勾选框都要查, 不能每行各建一份 */
export function keySetOf(model: SelectionModel, keys: Key[]) {
  const shown = model.rowSelection.type === 'radio' ? keys.slice(0, 1) : keys;
  if (shown !== keys) return new Set(shown);

  let set = keySets.get(keys);
  if (!set) keySets.set(keys, (set = new Set(keys)));
  return set;
}

/** 当前页可勾 (未禁用) 行的 key, 顺序即显示顺序. 全选, 反选, shift 连选都只作用于它们 */
export function pageKeysOf(model: SelectionModel) {
  const rows = flatten(model.pageStore.get('page'), model.childrenColumnName);
  return rows
    .map((record, index) => model.getRowKey(record, index))
    .filter((key) => !model.checkboxPropsOf(key).disabled);
}

/**
 * 写入勾选并回调 `onChange`, 对应 antd `useSelection` 的 setSelectedKeys.
 * 不保留跨页时, 当前数据里找不到的 key 在这里剔除.
 */
export function setSelectedKeys(model: SelectionModel, keys: Key[], method: RowSelectMethod) {
  const { rowSelection, preserved } = model;
  let available: Key[];
  let records: (object | undefined)[];

  if (rowSelection.preserveSelectedRowKeys) {
    preserved.current = new Map(
      keys.map((key) => [key, model.recordOf(key) ?? preserved.current.get(key)]),
    );
    available = keys;
    records = keys.map((key) => preserved.current.get(key));
  } else {
    available = keys.filter((key) => model.recordOf(key));
    records = available.map(model.recordOf);
  }

  if (!model.controlled) model.store.setSelection(available);
  rowSelection.onChange?.(available, records as object[], { type: method });
}

/** 当前勾选 (radio 只认第一个) */
function selectedKeys(model: SelectionModel) {
  return Array.from(keySetOf(model, model.store.get('selection')));
}

/**
 * 点一行的勾选框. 对应 antd checkbox 的 onChange, 只保留 checkStrictly 这一支 —— 父子联动走 antd 原生.
 * @param model - 当前配置
 * @param key - 被点的行
 * @param nativeEvent - 原生事件: 看 shift 判连选, 并透传给 onSelect
 */
export function toggleRow(model: SelectionModel, key: Key, nativeEvent: Event) {
  const { shiftKey } = nativeEvent as MouseEvent;
  const { rowSelection } = model;
  const current = selectedKeys(model);
  const keySet = new Set(current);
  const checked = keySet.has(key);
  const pageKeys = pageKeysOf(model);
  const index = pageKeys.indexOf(key);
  const isMultiple = keySet.size > 0 && pageKeys.some((k) => keySet.has(k));

  if (shiftKey && isMultiple) {
    // 起点到本行整段: 段内有未选的就全选, 否则全取消
    const from = model.prevIndex.current ?? index;
    const range = pageKeys.slice(Math.min(from, index), Math.max(from, index) + 1);
    const shouldSelect = range.some((k) => !keySet.has(k));
    // 取消时整段都算变动, 含本来就没选的那几行 —— antd 的 onSelectMultiple 就是这么给的
    const changed = shouldSelect ? range.filter((k) => !keySet.has(k)) : range;

    for (const k of changed) {
      if (shouldSelect) keySet.add(k);
      else keySet.delete(k);
    }
    const keys = Array.from(keySet);
    rowSelection.onSelectMultiple?.(
      !checked,
      keys.map(model.recordOf) as object[],
      changed.map(model.recordOf) as object[],
    );
    setSelectedKeys(model, keys, 'multiple');
  } else {
    const keys = checked ? current.filter((k) => k !== key) : [...current, key];
    rowSelection.onSelect?.(
      model.recordOf(key) as object,
      !checked,
      keys.map(model.recordOf) as object[],
      nativeEvent,
    );
    setSelectedKeys(model, keys, 'single');
  }

  // antd 在两支之后统一改起点, 连选那一支里 multipleSelect 自己设的起点被这里覆盖
  model.prevIndex.current = checked ? null : index;
}

/** 点一行的单选框 */
export function pickRadio(model: SelectionModel, key: Key, nativeEvent: Event) {
  if (selectedKeys(model).includes(key)) return;
  model.rowSelection.onSelect?.(
    model.recordOf(key) as object,
    true,
    [model.recordOf(key) as object],
    nativeEvent,
  );
  setSelectedKeys(model, [key], 'single');
}

/** 表头全选框: 当前页可勾行已全选就全取消, 否则补全 */
export function toggleAll(model: SelectionModel) {
  const keySet = new Set(selectedKeys(model));
  const pageKeys = pageKeysOf(model);
  const allChecked = pageKeys.every((key) => keySet.has(key));
  const changed = allChecked ? pageKeys : pageKeys.filter((key) => !keySet.has(key));

  for (const key of changed) {
    if (allChecked) keySet.delete(key);
    else keySet.add(key);
  }
  const keys = Array.from(keySet);
  model.rowSelection.onSelectAll?.(
    !allChecked,
    keys.map(model.recordOf) as object[],
    changed.map(model.recordOf) as object[],
  );
  setSelectedKeys(model, keys, 'all');
  model.prevIndex.current = null;
}

/**
 * 全选所有: 可勾行全选, 已选的禁用行保留.
 *
 * antd 取的是排序筛选后, 分页前的数据, 那份拿不到; 这里取 dataSource 顶层行 —— 只在本地分页叠本地筛选时与 antd 不同.
 * @param model - 当前配置
 * @param data - 表格的 dataSource
 */
export function selectEverything(model: SelectionModel, data: readonly object[]) {
  const keySet = new Set(selectedKeys(model));
  const keys = data
    .map((record, index) => model.getRowKey(record, index))
    .filter((key) => !model.checkboxPropsOf(key).disabled || keySet.has(key));

  setSelectedKeys(model, keys, 'all');
}

/** 反选当前页, 禁用行不动. 只翻顶层行, 与 antd 同 */
export function invertPage(model: SelectionModel) {
  const keySet = new Set(selectedKeys(model));

  model.pageStore.get('page').forEach((record, index) => {
    const key = model.getRowKey(record, index);
    if (model.checkboxPropsOf(key).disabled) return;
    if (keySet.has(key)) keySet.delete(key);
    else keySet.add(key);
  });
  const keys = Array.from(keySet);
  model.rowSelection.onSelectInvert?.(keys);
  setSelectedKeys(model, keys, 'invert');
}

/** 清空, 已选的禁用行保留 */
export function selectNone(model: SelectionModel) {
  model.rowSelection.onSelectNone?.();
  const keys = selectedKeys(model).filter((key) => model.checkboxPropsOf(key).disabled);
  setSelectedKeys(model, keys, 'none');
}

/** 一行勾选框的显示属性, 不含勾选态 */
export function rowCheckboxProps(model: SelectionModel, key: Key): CheckboxProps {
  const props = model.checkboxPropsOf(key);
  // 树形数据不许 getCheckboxProps 定半选, 与 antd 同
  return model.isTree ? { ...props, indeterminate: false } : props;
}
