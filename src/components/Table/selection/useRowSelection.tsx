import type { Key, ReactNode } from 'react';
import type { TableProps } from 'antd';
import type {
  ColumnType,
  ExpandableConfig,
  TableLocale,
  TableRowSelection,
} from 'antd/es/table/interface';
import type { CheckboxPropsOf, PageStore, SelectionModel } from './selectionModel';
import type { TableStore } from './tableStore';
import {
  cloneElement,
  isValidElement,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { ConfigProvider } from 'antd';
import enUS from 'antd/es/locale/en_US';
import { createSliceStore } from '../../SliceStore';
import { HeaderCell, PageProbe, RowCell } from './SelectionCells';
import { flatten } from './selectionModel';

/**
 * 勾选的实现开关. 置 true 则一律交还 antd 原生 rowSelection, 用来排查是不是自实现的问题.
 *
 * 自实现的理由: antd 的勾选列依赖选中集合, 每勾一下都重建, rc-table 随之整表重渲染; 见 .scratch/table-selection/spec.md
 */
const NATIVE_SELECTION = false;

/** antd 给勾选列 `<col>` 挂类名的内部键, 列宽样式认它. 包没有导出, 只能照抄字符串 */
const INTERNAL_COL_DEFINE = 'RC_TABLE_INTERNAL_COL_DEFINE';

/** 当前页还没接出来前的占位 */
const NO_PAGE: readonly object[] = [];

const unsubscribeNothing = () => undefined;
const noSubscribe = () => unsubscribeNothing;

interface Options<T extends object> {
  rowSelection?: TableRowSelection<T>;
  data: readonly T[];
  rowKey: TableProps<T>['rowKey'];
  store: TableStore;
  summary?: TableProps<T>['summary'];
  expandable?: ExpandableConfig<T>;
  locale?: TableLocale;
  getPopupContainer?: (node: HTMLElement) => HTMLElement;
}

/**
 * 接管 antd 的 rowSelection: 勾选状态放进 `store`, 勾选列自己画, 勾一行只重渲染那一行的勾选框.
 *
 * 树形数据且 `checkStrictly: false` (父子联动) 时交还 antd 原生, 那条路慢但没有自实现.
 * @returns 交给 antd 的 rowSelection (只在交还原生时有), 要插进列里的勾选列, 以及改写过的 summary 与 expandable
 */
export function useRowSelection<T extends object>(options: Options<T>) {
  const { rowSelection: input, data: inputData, rowKey, store, expandable } = options;
  const config = useContext(ConfigProvider.ConfigContext);
  // 组件内部一律按 object 处理, 泛型只服务调用点
  const rowSelection = input as TableRowSelection<object> | undefined;
  const data = inputData as readonly object[];
  const childrenColumnName = expandable?.childrenColumnName ?? 'children';
  const isTree =
    !expandable?.expandedRowRender &&
    data.some((record) => !!(record as Record<string, unknown>)?.[childrenColumnName]);
  const native =
    !!rowSelection && (NATIVE_SELECTION || (isTree && rowSelection.checkStrictly === false));
  const owned = !!rowSelection && !native;
  const controlled = !!rowSelection && 'selectedRowKeys' in rowSelection;

  const [pageStore] = useState<PageStore>(() =>
    createSliceStore<{ page: readonly object[] }>({ page: { initial: NO_PAGE } }),
  );
  // 点击时才改的可变盒子, 不驱动渲染. 不用 useRef: 它们随 model 进渲染, React 编译器不许渲染期碰 ref
  const [prevIndex] = useState(() => ({ current: null as number | null }));
  const [preserved] = useState(() => ({ current: new Map<Key, object | undefined>() }));

  const getRowKey = useMemo(
    () =>
      typeof rowKey === 'function'
        ? (rowKey as (record: object, index?: number) => Key)
        : (record: object) => (record as Record<string, Key>)?.[(rowKey as string) ?? 'key'],
    [rowKey],
  );

  const prefixCls = config.getPrefixCls('table');
  const locale = useMemo(
    () => ({ ...enUS.Table, ...config.locale?.Table, ...options.locale }),
    [config.locale, options.locale],
  );
  const getPopupContainer = options.getPopupContainer ?? config.getPopupContainer;

  const model = useMemo((): SelectionModel | undefined => {
    if (!owned) return undefined;

    const records = new Map<Key, object>();
    flatten(data, childrenColumnName).forEach((record, index) =>
      records.set(getRowKey(record, index), record),
    );
    const checkboxProps = new Map<Key, CheckboxPropsOf>();

    return {
      rowSelection,
      store,
      pageStore,
      prefixCls,
      isTree,
      childrenColumnName,
      controlled,
      getRowKey,
      recordOf: (key) => records.get(key),
      checkboxPropsOf: (key) => {
        let props = checkboxProps.get(key);
        if (!props) {
          const record = records.get(key);
          props = (record && rowSelection.getCheckboxProps?.(record)) || {};
          checkboxProps.set(key, props);
        }
        return props;
      },
      prevIndex,
      preserved,
      data,
      locale,
      getPopupContainer,
    };
  }, [
    owned,
    rowSelection,
    store,
    pageStore,
    prefixCls,
    isTree,
    childrenColumnName,
    controlled,
    getRowKey,
    data,
    locale,
    getPopupContainer,
  ]);

  // 受控: store 只做镜像, 让勾选框与外部监听者都从 store 读
  const selectedRowKeys = rowSelection?.selectedRowKeys;
  useLayoutEffect(() => {
    if (controlled) store.setSelection(selectedRowKeys ?? []);
  }, [controlled, selectedRowKeys, store]);

  // 默认勾选只认挂载那一次, 与 antd 同
  const defaultKeys = useRef(rowSelection?.defaultSelectedRowKeys);
  useLayoutEffect(() => {
    if (defaultKeys.current && !controlled) store.setSelection(defaultKeys.current);
  }, []);

  // 关掉勾选就清空, 否则再打开时会冒出上一次的勾选
  const enabled = !!rowSelection;
  useLayoutEffect(() => {
    if (!enabled) store.clearSelection();
  }, [enabled, store]);

  // 非受控且不保留跨页时, 数据换了就剔除已不在数据里的 key. antd 只在下次点击时才剔除, 而外部监听者等不到下次点击
  const preserve = !!rowSelection?.preserveSelectedRowKeys;
  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (controlled || preserve) return;

    const keys = new Set(
      flatten(data, childrenColumnName).map((record, index) => getRowKey(record, index)),
    );
    const current = store.get('selection');
    const kept = current.filter((key) => keys.has(key));
    if (kept.length !== current.length) store.setSelection(kept);
  }, [data, controlled, preserve, childrenColumnName, getRowKey, store]);

  // 交还原生时 antd 要从 props 拿勾选, 于是只有这条路订阅 store 整表重渲染
  const nativeKeys = useSyncExternalStore(
    native ? (onChange) => store.subscribe('selection', onChange) : noSubscribe,
    () => store.get('selection'),
  );
  const nativeRowSelection = useMemo((): TableRowSelection<T> | undefined => {
    if (!native || !input) return undefined;
    return {
      ...input,
      selectedRowKeys: input.selectedRowKeys ?? nativeKeys,
      onChange: (keys, rows, info) => {
        if (!controlled) store.setSelection(keys);
        input.onChange?.(keys, rows, info);
      },
    };
  }, [native, input, nativeKeys, controlled, store]);

  const selectionColumn = useMemo((): ColumnType<object> | undefined => {
    if (!model) return undefined;
    const { selections, type } = model.rowSelection;

    return {
      key: 'selection-column',
      width: model.rowSelection.columnWidth,
      fixed: model.rowSelection.fixed,
      className: `${prefixCls}-selection-column`,
      title: <HeaderCell model={model} />,
      render: (_: unknown, record: object, index: number) => (
        <RowCell
          model={model}
          record={record}
          index={index}
          rowKey={model.getRowKey(record, index)}
        />
      ),
      onCell: model.rowSelection.onCell,
      align: model.rowSelection.align,
      [INTERNAL_COL_DEFINE]: {
        className: `${prefixCls}-selection-col${selections && type !== 'radio' ? ` ${prefixCls}-selection-col-with-dropdown` : ''}`,
      },
    } as ColumnType<object>;
  }, [model, prefixCls]);

  // 当前页只有 summary 这一个出口, 探针挂进去; 页面自己的 summary 是元素时塞进它的 children, 保住 Table.Summary 的 fixed
  const userSummary = options.summary as ((data: readonly object[]) => ReactNode) | undefined;
  const summary = useCallback(
    (page: readonly object[]) => {
      const probe = <PageProbe key="selection-page-probe" pageStore={pageStore} data={page} />;
      const node = userSummary?.(page);
      if (isValidElement<{ children?: ReactNode }>(node)) {
        return cloneElement(node, undefined, node.props.children, probe);
      }
      return (
        <>
          {node}
          {probe}
        </>
      );
    },
    [pageStore, userSummary],
  );

  // 勾选列在首位时, 树形的展开图标让到下一列. 照抄 antd InternalTable 的换算, 两边才落在同一列
  const mergedExpandable = useMemo(() => {
    if (!owned || !isTree) return expandable;
    const index = expandable?.expandIconColumnIndex;
    if (index === undefined) return { ...expandable, expandIconColumnIndex: 1 };
    if (index > 0) return { ...expandable, expandIconColumnIndex: index - 1 };
    return expandable;
  }, [owned, isTree, expandable]);

  return {
    nativeRowSelection,
    selectionColumn: selectionColumn as ColumnType<T> | undefined,
    summary: owned ? (summary as TableProps<T>['summary']) : options.summary,
    expandable: mergedExpandable,
  };
}

/**
 * 把勾选列插进列里. 列里有 `Table.SELECTION_COLUMN` 占位时由 `anchor` 记下它前一列, 插在那一列之后; 没有则放首位.
 *
 * 固定方向未声明时跟邻列走, 与 antd 同.
 * @param columns - 已经过列筛选, 排序的最终列
 * @param column - 勾选列
 * @param anchor - 占位前一列的 dataIndex; 占位在首位时为 null, 没有占位时为 undefined
 */
export function insertSelectionColumn<C extends { fixed?: unknown; dataIndex?: unknown }>(
  columns: C[],
  column: C | undefined,
  anchor: unknown,
) {
  if (!column) return columns;

  const at =
    anchor === undefined || anchor === null
      ? 0
      : columns.findIndex((col) => col.dataIndex === anchor) + 1;
  const prev = columns[at - 1];
  const next = columns[at];
  const fixed = column.fixed ?? (next?.fixed !== undefined ? next.fixed : prev?.fixed);

  return [...columns.slice(0, at), { ...column, fixed }, ...columns.slice(at)];
}
