import type { QueryBarProps } from '../QueryBar';
import type { TableProps } from 'antd';
import type { RowLayoutColumnNum } from '@south/components';
import type { ComponentProps, ReactNode, Ref } from 'react';
import type { QueryFetcher, QuerySlice, QueryState, QueryStore } from './store/queryStore';
import type { MergedSliceStore, VerbsOf } from '../SliceStore';
import type { BaseTableProps, TableState, TableStore } from '../Table';
import { propsMerge, useEvent } from '@south/components';
import { Form } from 'antd';
import { useEffect, useImperativeHandle, useState } from 'react';
import { BaseCard } from '../Card';
import { BasePagination } from '../Pagination';
import { QueryBar } from '../QueryBar';
import { mergeSliceStores, useSlice } from '../SliceStore';
import { BaseTable, createTableStore } from '../Table';
import { createQueryStore } from './store/queryStore';
import { toQueryParams } from './store/transform';

/**
 * 一片状态的归属.
 *
 * `external` 的准确含义是**显示覆盖**, 不是接管行为 —— 组件内部始终维护并使用自己那份值,
 * 取数, 跨片联动与订阅通知一律按内部值走, 页面传的值只在渲染取值时盖住显示.
 *
 * 因此页面拿到 `onChange` 却不回写时, 会看到「条件没变但结果变了」: 表格已按内部值取了新数据,
 * 而摘要显示的还是页面那份旧值. 这是本设计认下的代价, 不做告警.
 */
export type SliceOwner = 'internal' | 'external';

/**
 * 一片状态在 props 上的声明.
 *
 * 判别联合: 写了 `owner: 'external'`, `value` 与 `onChange` 就是必给的, 漏一个是编译错误.
 * 不做成「owner 单列一个 prop」或「受控清单数组」—— 那两种的约束建立在泛型推导不退化上,
 * 而页面用对象展开传 props 时它会安静退化, 一个静默失效的类型约束比没有约束更糟.
 */
export type SliceProp<T> =
  | {
      /** 归属, 缺省 internal. 语义见 {@link SliceOwner} */
      owner?: 'internal';
      /** 初值 */
      initial?: T;
      /** 该片变更后的通知. 非受控片给它只为观察 */
      onChange?: (next: T) => void;
    }
  | {
      /** 归属. 语义见 {@link SliceOwner} —— external 只是显示覆盖 */
      owner: 'external';
      /** 显示用的值 */
      value: T;
      /** 该片变更后的通知. 受控片必须给, 否则页面永远收不到变更 */
      onChange: (next: T) => void;
    };

/**
 * 分页器的展示参数, 与状态声明平铺在同一个对象里透传给 `BasePagination`.
 *
 * 页码, 页大小, 总数与翻页归 store, `disabled` 归取数状态, 都不在这里 —— `onChange` 在状态声明里
 * 是 `(next: PaginationData)`, 与 antd 的 `(page, pageSize)` 同名异签; 页大小的初值走 `initial`,
 * `defaultCurrent` 与 `defaultPageSize` 在受控的分页器上不生效, 一并拦掉.
 */
type PaginationDisplay = Omit<
  ComponentProps<typeof BasePagination>,
  'current' | 'pageSize' | 'total' | 'disabled' | 'onChange' | 'defaultCurrent' | 'defaultPageSize'
>;

/** 分页那一片在 props 上的声明: 状态归属加分页器展示参数 */
type PaginationProp = SliceProp<PaginationData> & PaginationDisplay;

/** 分页受控时 ref 上没有 `set` —— 受控片只读, 见 {@link SliceOwner} */
type SettableOf<T> = T extends { owner: 'external' } ? never : 'pagination';

/** ref 交出去的全貌: 查询状态加表格内部状态 (勾选等), 片与动词都并在一起 */
export type SearchTableStore<TItem, TSettable extends QuerySlice = 'pagination'> = MergedSliceStore<
  QueryState<TItem>,
  TableState,
  VerbsOf<QueryStore<TItem, TSettable>>,
  VerbsOf<TableStore>
>;

/**
 * 取一片的起点.
 *
 * 受控片拿首次的受控值当内部初值: 内部那份才是驱动取数的, 不播种的话首屏会按空条件取一次.
 * @param slice - 该片的 props 声明
 */
function initialOf<T>(slice?: SliceProp<T>) {
  if (!slice) return undefined;

  return slice.owner === 'external' ? slice.value : slice.initial;
}

interface Props<TItem extends object, TPagination extends PaginationProp | false | undefined> {
  /** 搜索项定义, 声明顺序就是排布顺序 */
  searchList: BaseSearchList[];
  /** 表格列定义 */
  columns: TableColumn<TItem>[];
  /** 取数函数. 收平铺的条件与分页, 可以把 service 直接传进来 */
  fetchPage: QueryFetcher<TItem>;
  /** 已提交条件那一片. 不传即由组件自己维护 */
  committed?: SliceProp<BaseFormData>;
  /**
   * 分页那一片. 不传即由组件自己维护, 给 `false` 则这张表没有分页可言 —— 分页器不渲染.
   *
   * 状态声明 (`owner` / `initial` / `value` / `onChange`) 之外的键是分页器的展示参数, 与
   * {@link Props.queryBarProps} 同口径合并后透传 `BasePagination`.
   *
   * 关掉的只是分页器: 那一片状态照常活着, 没人改它于是恒为第一页, 取数函数收到的 `page`
   * 与 `pageSize` 由它自己决定要不要看.
   */
  pagination?: TPagination;
  /** 搜索栏一行几列, 透传 QueryBar */
  columnNum?: RowLayoutColumnNum;
  /** 搜索栏可折叠到的行数档位, 透传 QueryBar */
  foldRows?: number[];
  /** 搜索栏初始折叠到几行, 透传 QueryBar */
  defaultFoldRows?: number;
  /** 行的唯一键, 原样透传 antd. 键要由几个字段拼出来时给函数 */
  rowKey?: TableProps<TItem>['rowKey'];
  /** 展开行, 原样透传 antd. 展开了哪几行归页面, 这一层不碰 */
  expandable?: TableProps<TItem>['expandable'];
  /**
   * true 则挂载时不自动取数, 全部由 ref 触发.
   *
   * 给在 keepalive 里的页面用: 那里的 `useEffectOnActive` 挂载时也跑一次, 不关掉就与组件自己的
   * 挂载取数重一发. 且 `Activity` 每次把页面切回可见都会重跑 effect, 不给它的页面每切回一次就多取一次数.
   */
  manual?: boolean;
  /** 表格操作行左侧的操作区, 与右侧的刷新, 列筛选同行. 哑的: 放什么由页面决定, 这里只留位置 */
  toolbar?: ReactNode;
  /** 操作行是否跟着吸顶, 表头恒吸, 不受它影响 —— 滚动时看不见列名, 数据就读不成 */
  stickyToolbar?: boolean;
  /**
   * 外部取数中, 与内部那一次取或.
   *
   * 本地模式下真正的等待在页面那次取全量上 —— 内部的 `fetchPage` 只是一遍同步的筛, 它的 loading
   * 一闪而过, 表格靠它会先空一屏再冒出数据.
   */
  isLoading?: boolean;
  /**
   * 重拉数据. **给了它就进本地模式**, 语义见 `QueryBar` 的同名 prop.
   *
   * 一次拉全在客户端筛的页面走这条: 全量归页面, `fetchPage` 只对手上那份做筛选与排序,
   * 而这个回调负责把全量取新, 取回来后由页面调一次 `reload` 让它重筛.
   */
  onRefresh?: () => Promise<unknown>;
  /**
   * 透传给搜索栏的参数.
   *
   * 上面那些平铺参数是简化写法: 内部先把它们拼成一份默认值, 再与这里合并后一次性交下去.
   * 同名时以这里为准, 同名事件则内外两个都调.
   *
   * 条件那一片的权威在 store, 所以 `committed` 与 `onSearch` 不在这里 —— 要改走 `committed` 那个
   * 受控入口; `list` 与 `form` 同理归 `searchList` 与本层.
   */
  queryBarProps?: Omit<QueryBarProps, 'list' | 'committed' | 'form' | 'onSearch'>;
  /**
   * 透传给表格的参数. 合并口径同 {@link Props.queryBarProps}.
   *
   * 列走平铺的 `columns`, 数据源归 store, 两者都不在这里.
   */
  baseTableProps?: Omit<BaseTableProps<TItem>, 'columns' | 'dataSource'>;
  /**
   * 拿到查询状态管理器: 读条件, 改条件, 重查都从它走; 表格内部状态 (勾选) 也并在上面.
   * 只用得到查询那一半的页面照旧写 `useRef<QueryStore>`, 所以两种都收
   */
  ref?:
    | Ref<QueryStore<TItem, SettableOf<TPagination>>>
    | Ref<SearchTableStore<TItem, SettableOf<TPagination>>>;
}

/**
 * 搜索栏加表格加分页的排布, 外带查询状态.
 *
 * 状态与请求都在内部的 store 里, 页面只给声明与一个取数函数, 其余从 ref 交出去的 store 上走.
 * 它认识查询与分页, 但不认识任何业务 —— 列与搜索项都从 props 来.
 *
 * 形状上通用而位置先留在 src, 第二个列表页落地时再看要不要搬进包.
 * @param props - 组件参数
 */
export function SearchTable<
  TItem extends object,
  TPagination extends PaginationProp | false | undefined = undefined,
>(props: Props<TItem, TPagination>) {
  const {
    searchList,
    columns,
    fetchPage,
    committed: committedProp,
    columnNum,
    foldRows,
    defaultFoldRows,
    rowKey,
    manual,
    toolbar,
    stickyToolbar,
    expandable,
    isLoading,
    onRefresh,
    queryBarProps,
    baseTableProps,
    ref,
  } = props;
  // 泛型收窄只服务 ref 的类型; 组件内部要改得动分页 (用户点页码走的就是这条路), 所以这里放宽
  const paginationInput = props.pagination as PaginationProp | false | undefined;
  /** 分页器要不要渲染. 与「那一片归谁」是两件事, 后者在关掉分页时无从谈起 */
  const isPaged = paginationInput !== false;
  const paginationProp = isPaged ? paginationInput : undefined;
  // 状态声明四个键拆走, 剩下的就是展示参数; 拆走的变量不再用, 靠 ignoreRestSiblings 放行
  const { owner, initial, value, onChange, ...paginationDisplay } = (paginationProp ?? {}) as {
    owner?: unknown;
    initial?: unknown;
    value?: unknown;
    onChange?: unknown;
  } & PaginationDisplay;

  // 表单实例由这一层持有: ref 的 getDraft 要读实时值, 而 draft 只住在这个实例里
  const [form] = Form.useForm();

  // 转发身份恒定而内部读到最新: store 只造一次, 直接把闭包交进去会把第一帧的 fetch 与回调焊死在里面
  const runFetch = useEvent(fetchPage);
  const runToParams = useEvent((values: BaseFormData) => toQueryParams(values, searchList));
  const notifyCommitted = useEvent((next: BaseFormData) => committedProp?.onChange?.(next));
  const notifyPagination = useEvent((next: PaginationData) => paginationProp?.onChange?.(next));

  const [store] = useState(() =>
    createQueryStore<TItem>({
      fetch: runFetch,
      toParams: runToParams,
      readDraft: () => form.getFieldsValue(),
      committed: { initial: initialOf(committedProp), onChange: notifyCommitted },
      pagination: { initial: initialOf(paginationProp), onChange: notifyPagination },
    }),
  );

  const [tableStore] = useState(createTableStore);
  // 片的类型推不出来, 见 mergeSliceStores
  const [handle] = useState(() =>
    mergeSliceStores<
      QueryState<TItem>,
      TableState,
      VerbsOf<QueryStore<TItem>>,
      VerbsOf<TableStore>
    >(store, tableStore),
  );

  useImperativeHandle(
    ref as Ref<SearchTableStore<TItem, SettableOf<TPagination>>>,
    () => handle as unknown as SearchTableStore<TItem, SettableOf<TPagination>>,
    [handle],
  );

  useEffect(() => {
    /*
     * 挂载即取一次: 列表页首屏就该有数据.
     *
     * **没有 cleanup**: store 只是 useState 拿着的一坨状态, 组件实例被回收时它跟着走, 而订阅由
     * `useSyncExternalStore` 自己解. 在这里销毁它反而会出事 —— keepalive 走 React 的 `Activity`,
     * 藏起页面时照样跑 cleanup, 而 state 是保留的, 于是切回来拿到的是一个已经销毁的 store.
     */
    if (!manual) store.reload();
    // manual 只在挂载那一刻起作用, 中途改它不该重新取数
  }, [store]);

  // 片的类型要显式给: 组件里 TItem 还没定, TS 沿 QueryStore 的继承链反推不出 QueryState<TItem>
  const innerCommitted = useSlice<QueryState<TItem>, 'committed'>(store, 'committed');
  const innerPagination = useSlice<QueryState<TItem>, 'pagination'>(store, 'pagination');
  const result = useSlice<QueryState<TItem>, 'result'>(store, 'result');
  // 受控只盖显示: 内部那份照常驱动取数, 这里只决定屏幕上显示谁
  const committed = committedProp?.owner === 'external' ? committedProp.value : innerCommitted;
  const pagination = paginationProp?.owner === 'external' ? paginationProp.value : innerPagination;

  /** 平铺参数拼成的那份默认值, 与口袋合并后一次性交给搜索栏 */
  const queryBar = propsMerge(
    {
      isSticky: true,
      isLoading: result.loading,
      columnNum,
      foldRows,
      defaultFoldRows,
      onRefresh,
    },
    queryBarProps,
  );

  /** 同上. `getPage` 走事件合成: 内部那一下不能被页面传的同名回调静默拿掉 */
  const table = propsMerge(
    {
      isStickyHeader: true,
      isStickyToolbar: stickyToolbar,
      isLoading: result.loading || isLoading,
      rowKey,
      expandable,
      leftContent: toolbar,
    },
    baseTableProps,
    { getPage: () => store.reload() },
  );

  const pager = propsMerge({ isSticky: true }, paginationDisplay);

  return (
    <div>
      {/* 被 Omit 的那几个写在展开之后: 它们归 store, 不接受覆盖 */}
      <QueryBar
        {...queryBar}
        list={searchList}
        form={form}
        committed={committed}
        onSearch={(values) => store.search(() => values)}
      />

      <BaseCard className="mt-10px">
        <BaseTable {...table} columns={columns} dataSource={result.items} store={tableStore} />

        {isPaged && (
          <BasePagination
            {...pager}
            disabled={result.loading}
            current={pagination.page}
            pageSize={pagination.pageSize}
            total={result.total}
            onChange={(page, pageSize) => store.set('pagination', () => ({ page, pageSize }))}
          />
        )}
      </BaseCard>
    </div>
  );
}
