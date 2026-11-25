/** 数量与单价同一口径: 不分组, 小数照实最多 6 位, 不补零 */
const SIX = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 6, useGrouping: false });

/** 差值不舍: 15 位是后端 decimal 的 scale, 再往后没有业务数字 */
const FULL = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 15, useGrouping: false });

/** 舍完为零的负数 Intl 写作 -0; TS 的 lib 还没收 signDisplay: 'negative', 只能就地改 */
const format = (formatter: Intl.NumberFormat, value: number) => {
  const text = formatter.format(value);
  return text === '-0' ? '0' : text;
};

/**
 * 数量.
 * @param value - 数量
 */
export function fmtQty(value: number): string;
export function fmtQty(value?: number): string | undefined;
export function fmtQty(value?: number): string | undefined {
  return typeof value === 'number' ? format(SIX, value) : undefined;
}

/**
 * 单价.
 * @param value - 单价
 */
export function fmtPrice(value: number): string;
export function fmtPrice(value?: number): string | undefined;
export function fmtPrice(value?: number): string | undefined {
  return typeof value === 'number' ? format(SIX, value) : undefined;
}

/**
 * 差值算不算零: 浮点尾巴 (7e-15 这种) 不算有差.
 * @param value - A − B
 */
export function isZeroDiff(value: number): boolean {
  return Math.abs(value) < 1e-9;
}

/**
 * 差值: 零写零, 否则不舍到显示精度, 照实写.
 * @param value - A − B
 */
export function fmtDiff(value: number): string;
export function fmtDiff(value?: number): string | undefined;
export function fmtDiff(value?: number): string | undefined {
  if (typeof value !== 'number') return undefined;
  return isZeroDiff(value) ? '0' : format(FULL, value);
}
