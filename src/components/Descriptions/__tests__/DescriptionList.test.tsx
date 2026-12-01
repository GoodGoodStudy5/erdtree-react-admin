import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { DescriptionList } from '../DescriptionList';

/** 各 dt / dd 的文字 */
function texts(container: HTMLElement, selector: 'dt' | 'dd') {
  return Array.from(container.querySelectorAll(selector)).map((node) => node.textContent);
}

const ITEMS = [
  { label: '合同号', value: 'C-1' },
  { label: '出口日期', value: '2026-01-01' },
];

describe('DescriptionList', () => {
  it('horizontal: 每项一对标签与值, 标签带冒号', () => {
    const { container } = render(<DescriptionList items={ITEMS} />);

    expect(texts(container, 'dt')).toEqual(['合同号:', '出口日期:']);
    expect(texts(container, 'dd')).toEqual(['C-1', '2026-01-01']);
  });

  it('vertical 与 inline 不带冒号', () => {
    for (const layout of ['vertical', 'inline'] as const) {
      const { container, unmount } = render(<DescriptionList layout={layout} items={ITEMS} />);

      expect(texts(container, 'dt')).toEqual(['合同号', '出口日期']);
      unmount();
    }
  });

  it('空值填占位符: null 与空串都算空, 0 是真值', () => {
    const { container } = render(
      <DescriptionList
        layout="inline"
        items={[
          { label: '空串', value: '' },
          { label: '没给', value: null },
          { label: '零', value: 0 },
        ]}
      />,
    );

    const values = texts(container, 'dd');
    expect(values[0]).toBe(values[1]);
    expect(values[0]).not.toBe('');
    expect(values[2]).toBe('0');
  });

  it('column: horizontal 每项占标签与值两列, vertical 每项一列; 不传时 vertical 自动折行', () => {
    const dl = (container: HTMLElement) => container.querySelector('dl') as HTMLElement;

    const horizontal = render(<DescriptionList items={ITEMS} column={2} />);
    expect(dl(horizontal.container).style.gridTemplateColumns).toBe('repeat(2, max-content 1fr)');
    horizontal.unmount();

    const vertical = render(<DescriptionList layout="vertical" items={ITEMS} column={3} />);
    expect(dl(vertical.container).style.gridTemplateColumns).toBe('repeat(3, minmax(0, 1fr))');
    vertical.unmount();

    const auto = render(<DescriptionList layout="vertical" items={ITEMS} />);
    expect(dl(auto.container).classList.contains('flex-wrap')).toBe(true);
  });

  it('wrap 默认标签不折行, 值可折行; 传入后覆盖', () => {
    const { container, rerender } = render(<DescriptionList items={ITEMS} />);
    expect(container.querySelector('dt')?.classList.contains('whitespace-nowrap')).toBe(true);
    expect(container.querySelector('dd')?.classList.contains('whitespace-nowrap')).toBe(false);

    rerender(<DescriptionList items={ITEMS} wrap={{ label: true, value: false }} />);
    expect(container.querySelector('dt')?.classList.contains('whitespace-nowrap')).toBe(false);
    expect(container.querySelector('dd')?.classList.contains('whitespace-nowrap')).toBe(true);
  });

  it('size 不传继承容器字号, 传入时按 antd 字体 token 落到 dl', () => {
    const { container, rerender } = render(<DescriptionList items={ITEMS} />);
    const dl = () => container.querySelector('dl') as HTMLElement;

    expect(dl().style.fontSize).toBe('');

    rerender(<DescriptionList items={ITEMS} size="small" />);
    expect(dl().style.fontSize).toBe('var(--ant-font-size-sm)');

    rerender(<DescriptionList items={ITEMS} size="middle" />);
    expect(dl().style.fontSize).toBe('var(--ant-font-size)');

    rerender(<DescriptionList items={ITEMS} size="large" />);
    expect(dl().style.fontSize).toBe('var(--ant-font-size-lg)');
  });

  it('vertical 标签走相对比例 0.85em, 值与其它排列均继承基准字号', () => {
    const { container, rerender } = render(<DescriptionList layout="vertical" items={ITEMS} />);
    const dt = () => container.querySelector('dt') as HTMLElement;
    const dd = () => container.querySelector('dd') as HTMLElement;

    expect(dt().style.fontSize).toBe('0.85em');
    expect(dd().style.fontSize).toBe('');

    rerender(<DescriptionList layout="horizontal" items={ITEMS} />);
    expect(dt().style.fontSize).toBe('');
    expect(dd().style.fontSize).toBe('');

    rerender(<DescriptionList layout="inline" items={ITEMS} />);
    expect(dt().style.fontSize).toBe('');
    expect(dd().style.fontSize).toBe('');
  });
});
