import type { BaseSearchList } from '#/form';

/**
 * 搜索项占几列: 显式给的为准, 否则日期区间 2, 其余 1.
 *
 * 行规划与实际渲染都读它: 两处各算一遍, 缺省一旦分叉, 折叠行数就和真实排布对不上.
 * @param item - 搜索项
 */
export function colSizeOf(item: BaseSearchList) {
  return item.colSize ?? (item.component === 'RangePicker' ? 2 : 1);
}
