import { describe, expect, it } from 'vitest';
import { fmtDiff, fmtPrice, fmtQty, isZeroDiff } from '../numberFormat';

describe('数量与单价口径', () => {
  it('不补零, 不分组', () => {
    expect(fmtQty(12.5)).toBe('12.5');
    expect(fmtQty(1234567)).toBe('1234567');
    expect(fmtPrice(12.5)).toBe('12.5');
  });

  it('小数照实最多 6 位', () => {
    expect(fmtQty(0.125)).toBe('0.125');
    expect(fmtPrice(1.23456789)).toBe('1.234568');
  });

  it('浮点尾巴与负零写干净', () => {
    expect(fmtQty(0.1 + 0.2)).toBe('0.3');
    expect(fmtQty(-0)).toBe('0');
    expect(fmtQty(-1e-7)).toBe('0');
  });

  it('空值交给调用方', () => {
    expect(fmtQty()).toBeUndefined();
    expect(fmtPrice()).toBeUndefined();
    expect(fmtDiff()).toBeUndefined();
  });
});

describe('差值口径', () => {
  it('浮点尾巴算零', () => {
    expect(isZeroDiff(7e-15)).toBe(true);
    expect(fmtDiff(7e-15)).toBe('0');
    expect(fmtDiff(-0)).toBe('0');
  });

  it('不舍到显示精度, 不带正号', () => {
    expect(fmtDiff(5e-7)).toBe('0.0000005');
    expect(fmtDiff(0.1234567)).toBe('0.1234567');
    expect(fmtDiff(-2)).toBe('-2');
  });
});
