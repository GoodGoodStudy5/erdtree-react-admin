import type { Key, ReactNode } from 'react';
import type { CheckboxChangeEvent, RadioChangeEvent } from 'antd';
import type { SelectionItem } from 'antd/es/table/interface';
import type { PageStore, SelectionModel } from './selectionModel';
import type { TableState } from './tableStore';
import { useCallback, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { Checkbox, Dropdown, Radio, Table } from 'antd';
import { DownOutlined } from '@ant-design/icons';
import { useSlice } from '../../SliceStore';
import {
  flatten,
  invertPage,
  keySetOf,
  pageKeysOf,
  pickRadio,
  rowCheckboxProps,
  selectEverything,
  selectNone,
  toggleAll,
  toggleRow,
} from './selectionModel';

/**
 * 把 rc-table 手里的当前页数据接出来. 由 `summary` 挂进表尾, 自己不渲染任何东西.
 *
 * 当前页 (antd 排序, 筛选, 分页之后的那份) 只活在 antd 内部, 公开出口只有 `summary(currentData)` 这一个.
 */
export function PageProbe(props: { pageStore: PageStore; data: readonly object[] }) {
  const { pageStore, data } = props;

  useLayoutEffect(() => pageStore.set('page', () => data), [pageStore, data]);

  return null;
}

/** `renderCell` 的旧式返回值 `{ children, props }`. 格子在组件里画, 只取得到 children */
function isRenderedCell(cell: unknown): cell is { children?: ReactNode } {
  return !!cell && typeof cell === 'object' && 'children' in cell && !('$$typeof' in cell);
}

/**
 * 一行的勾选格: 只订阅本行勾没勾, 别的行变了它不动.
 *
 * 选中行底色靠给 `tr` 加 antd 的 `row-selected` 类名: 行本身不重渲染, 类名由这里直接改 DOM.
 * effect 不带依赖: 行的 className 变了 React 会整串重写, 冲掉这里加的类名, 每次提交都要补回去.
 */
export function RowCell(props: {
  model: SelectionModel;
  record: object;
  index: number;
  rowKey: Key;
}) {
  const { model, record, index, rowKey } = props;
  const { store, rowSelection, prefixCls } = model;
  const subscribe = useCallback(
    (onChange: () => void) => store.subscribe('selection', onChange),
    [store],
  );
  const checked = useSyncExternalStore(subscribe, () =>
    keySetOf(model, store.get('selection')).has(rowKey),
  );
  const mark = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    mark.current?.closest('tr')?.classList.toggle(`${prefixCls}-row-selected`, checked);
  });

  const checkboxProps = rowCheckboxProps(model, rowKey);
  const onClick = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    checkboxProps.onClick?.(e as React.MouseEvent<HTMLInputElement>);
  };
  const node =
    rowSelection.type === 'radio' ? (
      <Radio
        aria-label={`Select row ${index + 1}`}
        {...(checkboxProps as object)}
        checked={checked}
        onClick={onClick}
        onChange={(e: RadioChangeEvent) => {
          pickRadio(model, rowKey, e.nativeEvent);
          checkboxProps.onChange?.(e as unknown as CheckboxChangeEvent);
        }}
      />
    ) : (
      <Checkbox
        aria-label={checked ? `Row ${index + 1} selected` : `Select row ${index + 1}`}
        {...checkboxProps}
        checked={checked}
        onClick={onClick}
        onChange={(e) => {
          toggleRow(model, rowKey, e.nativeEvent);
          checkboxProps.onChange?.(e);
        }}
      />
    );
  const cell = rowSelection.renderCell
    ? rowSelection.renderCell(checked, record, index, node)
    : node;

  return (
    <>
      {isRenderedCell(cell) ? cell.children : cell}
      <span hidden ref={mark} />
    </>
  );
}

/** 表头勾选格: 全选框与 selections 下拉. 订阅勾选与当前页, 两者变了都要重算全选/半选 */
export function HeaderCell(props: { model: SelectionModel }) {
  const { model } = props;
  const { store, pageStore, rowSelection, prefixCls, locale } = model;
  // 片类型从 store 的接口推不出来 (泛型方法挡住了推断), 只能写明
  const selection = useSlice<TableState, 'selection'>(store, 'selection');
  const page = useSlice<{ page: readonly object[] }, 'page'>(pageStore, 'page');

  if (rowSelection.type === 'radio') {
    const { columnTitle } = rowSelection;
    return typeof columnTitle === 'function' ? columnTitle(undefined) : columnTitle;
  }

  const keySet = keySetOf(model, selection);
  const rows = flatten(page, model.childrenColumnName).map((record, index) => {
    const key = model.getRowKey(record, index);
    return { key, checked: keySet.has(key), disabled: !!model.checkboxPropsOf(key).disabled };
  });
  const enabled = rows.filter((row) => !row.disabled);
  const disabled = rows.filter((row) => row.disabled);
  const checkedAll = enabled.every((row) => row.checked);
  const checkedSome = enabled.some((row) => row.checked);
  // 当前页全是禁用行时, 全选框只反映它们勾没勾, 不再可点
  const allDisabled = !!disabled.length && disabled.length === rows.length;
  const allDisabledChecked = allDisabled && disabled.every((row) => row.checked);
  const allDisabledSomeChecked = allDisabled && disabled.some((row) => row.checked);
  const titleProps = rowSelection.getTitleCheckboxProps?.() ?? {};
  const { selections, hideSelectAll } = rowSelection;

  const checkbox = (
    <Checkbox
      aria-label={selections ? 'Custom selection' : 'Select all'}
      {...titleProps}
      checked={allDisabled ? allDisabledChecked : !!rows.length && checkedAll}
      indeterminate={
        allDisabled ? !allDisabledChecked && allDisabledSomeChecked : !checkedAll && checkedSome
      }
      disabled={titleProps.disabled ?? (!rows.length || allDisabled)}
      onChange={(e) => {
        toggleAll(model);
        titleProps.onChange?.(e);
      }}
    />
  );

  if (rowSelection.columnTitle) {
    const { columnTitle } = rowSelection;
    return typeof columnTitle === 'function' ? columnTitle(checkbox) : columnTitle;
  }
  if (hideSelectAll) return null;

  return (
    <div className={`${prefixCls}-selection`}>
      {checkbox}
      {selections && (
        <div className={`${prefixCls}-selection-extra`}>
          <Dropdown
            getPopupContainer={model.getPopupContainer}
            menu={{
              items: menuOf(model, selections).map((item, index) => ({
                key: item.key ?? index,
                label: item.text,
                onClick: () => {
                  item.onSelect?.(pageKeysOf(model));
                  model.prevIndex.current = null;
                },
              })),
            }}
          >
            <span>
              <DownOutlined />
            </span>
          </Dropdown>
        </div>
      )}
    </div>
  );

  /** selections 展开成菜单项, 三个内置项换成本组件的实现 */
  function menuOf(model: SelectionModel, selections: NonNullable<typeof rowSelection.selections>) {
    const list =
      selections === true
        ? [Table.SELECTION_ALL, Table.SELECTION_INVERT, Table.SELECTION_NONE]
        : selections || [];

    return list.map((item): SelectionItem => {
      if (item === Table.SELECTION_ALL) {
        return {
          key: 'all',
          text: locale.selectionAll,
          onSelect: () => selectEverything(model, model.data),
        };
      }
      if (item === Table.SELECTION_INVERT) {
        return { key: 'invert', text: locale.selectInvert, onSelect: () => invertPage(model) };
      }
      if (item === Table.SELECTION_NONE) {
        return { key: 'none', text: locale.selectNone, onSelect: () => selectNone(model) };
      }
      return item as SelectionItem;
    });
  }
}
