import type { Key } from 'react';
import type { TableRowSelection } from 'antd/es/table/interface';
import type { TableStore } from '../selection/tableStore';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { Table } from 'antd';
import { describe, expect, it, vi } from 'vitest';
import { BaseTable } from '../BaseTable';

interface Row {
  id: string;
  name: string;
  children?: Row[];
}

const ROWS: Row[] = [
  { id: 'a', name: '甲' },
  { id: 'b', name: '乙' },
  { id: 'c', name: '丙' },
  { id: 'd', name: '丁' },
];
const COLUMNS: TableColumn<Row>[] = [{ title: '名称', dataIndex: 'name', width: 100 }];

/** 第 n 行 (从 0 起) 的勾选框. 表头那个不算 */
function rowBox(container: HTMLElement, n: number) {
  return container.querySelectorAll<HTMLInputElement>('tbody tr.ant-table-row input')[n];
}

function headerBox(container: HTMLElement) {
  return container.querySelector<HTMLInputElement>('thead input')!;
}

function checkedRows(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLInputElement>('tbody tr.ant-table-row input'),
  ).map((input) => input.checked);
}

function renderTable(rowSelection: TableRowSelection<Row>, rows: Row[] = ROWS) {
  const ref = createRef<TableStore>();
  const view = render(
    <BaseTable<Row>
      ref={ref}
      isOperate={false}
      columns={COLUMNS}
      dataSource={rows}
      rowSelection={rowSelection}
    />,
  );
  return { ...view, ref };
}

describe('BaseTable 勾选', () => {
  it('非受控勾一行, 业务列一次都不重渲染', () => {
    const render$ = vi.fn((value: string) => value);
    const columns: TableColumn<Row>[] = [
      { title: '名称', dataIndex: 'name', width: 100, render: render$ },
    ];
    const { container } = render(
      <BaseTable<Row> isOperate={false} columns={columns} dataSource={ROWS} rowSelection={{}} />,
    );
    render$.mockClear();

    fireEvent.click(rowBox(container, 1));
    fireEvent.click(headerBox(container));

    expect(render$).not.toHaveBeenCalled();
    expect(checkedRows(container)).toEqual([true, true, true, true]);
  });

  it('勾一行回调 single, ref 读得到, 选中行带 antd 的选中类名', () => {
    const onChange = vi.fn();
    const { container, ref } = renderTable({ onChange });

    fireEvent.click(rowBox(container, 1));

    expect(onChange).toHaveBeenLastCalledWith(['b'], [ROWS[1]], { type: 'single' });
    expect(ref.current?.get('selection')).toEqual(['b']);
    expect(rowBox(container, 1).closest('tr')?.classList.contains('ant-table-row-selected')).toBe(
      true,
    );
    expect(rowBox(container, 0).closest('tr')?.classList.contains('ant-table-row-selected')).toBe(
      false,
    );
  });

  it('程序改勾选不回调 onChange, 勾选框跟着变', () => {
    const onChange = vi.fn();
    const { container, ref } = renderTable({ onChange });

    act(() => ref.current?.setSelection(['c']));
    expect(checkedRows(container)).toEqual([false, false, true, false]);
    act(() => ref.current?.clearSelection());
    expect(checkedRows(container)).toEqual([false, false, false, false]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('受控: 显示跟 selectedRowKeys 走, 点击只回调', () => {
    const onChange = vi.fn();
    const { container, rerender } = renderTable({ selectedRowKeys: ['a'], onChange });

    expect(checkedRows(container)).toEqual([true, false, false, false]);
    fireEvent.click(rowBox(container, 1));
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b'], [ROWS[0], ROWS[1]], { type: 'single' });
    expect(checkedRows(container)).toEqual([true, false, false, false]);

    rerender(
      <BaseTable<Row>
        isOperate={false}
        columns={COLUMNS}
        dataSource={ROWS}
        rowSelection={{ selectedRowKeys: ['d'], onChange }}
      />,
    );
    expect(checkedRows(container)).toEqual([false, false, false, true]);
  });

  it('defaultSelectedRowKeys 只作初值', () => {
    const { container } = renderTable({ defaultSelectedRowKeys: ['b'] });
    expect(checkedRows(container)).toEqual([false, true, false, false]);
  });

  it('换数据默认剔除不在新数据里的勾选', () => {
    const { container, ref, rerender } = renderTable({});
    fireEvent.click(rowBox(container, 0));
    fireEvent.click(rowBox(container, 1));

    rerender(
      <BaseTable<Row>
        ref={ref}
        isOperate={false}
        columns={COLUMNS}
        dataSource={ROWS.slice(1)}
        rowSelection={{}}
      />,
    );

    expect(ref.current?.get('selection')).toEqual(['b']);
  });

  it('preserveSelectedRowKeys 跨数据保留, 回调里带着离开的行', () => {
    const onChange = vi.fn();
    const rowSelection = { preserveSelectedRowKeys: true, onChange };
    const { container, ref, rerender } = renderTable(rowSelection);
    fireEvent.click(rowBox(container, 0));

    const next: Row[] = [{ id: 'e', name: '戊' }];
    rerender(
      <BaseTable<Row>
        ref={ref}
        isOperate={false}
        columns={COLUMNS}
        dataSource={next}
        rowSelection={rowSelection}
      />,
    );
    fireEvent.click(rowBox(container, 0));

    expect(onChange).toHaveBeenLastCalledWith(['a', 'e'], [ROWS[0], next[0]], { type: 'single' });
  });

  it('全选跳过禁用行, 部分勾选时表头半选', () => {
    const onChange = vi.fn();
    const { container } = renderTable({
      onChange,
      getCheckboxProps: (record) => ({ disabled: record.id === 'c' }),
    });

    fireEvent.click(rowBox(container, 0));
    expect(
      headerBox(container)
        .closest('.ant-checkbox')
        ?.classList.contains('ant-checkbox-indeterminate'),
    ).toBe(true);

    fireEvent.click(headerBox(container));
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b', 'd'], [ROWS[0], ROWS[1], ROWS[3]], {
      type: 'all',
    });
    expect(headerBox(container).checked).toBe(true);

    fireEvent.click(headerBox(container));
    expect(onChange).toHaveBeenLastCalledWith([], [], { type: 'all' });
  });

  it('shift 连选整段', () => {
    const onChange = vi.fn();
    const { container } = renderTable({ onChange });

    fireEvent.click(rowBox(container, 0));
    fireEvent.click(rowBox(container, 2), { shiftKey: true });

    expect(onChange).toHaveBeenLastCalledWith(['a', 'b', 'c'], [ROWS[0], ROWS[1], ROWS[2]], {
      type: 'multiple',
    });
  });

  it('radio 只能单选', () => {
    const onChange = vi.fn();
    const { container } = renderTable({ type: 'radio', onChange });

    fireEvent.click(rowBox(container, 0));
    fireEvent.click(rowBox(container, 2));

    expect(onChange).toHaveBeenLastCalledWith(['c'], [ROWS[2]], { type: 'single' });
    expect(checkedRows(container)).toEqual([false, false, true, false]);
  });

  it('renderCell 拿到的 checked 跟着勾选变', () => {
    const renderCell = vi.fn(
      // eslint-disable-next-line max-params -- antd 定的签名, 要的 node 在第四位
      (checked: boolean, _record: Row, _index: number, node: React.ReactNode) => (
        <span data-checked={String(checked)}>{node}</span>
      ),
    );
    const { container } = renderTable({ renderCell });

    fireEvent.click(rowBox(container, 0));

    expect(container.querySelectorAll('[data-checked="true"]')).toHaveLength(1);
  });

  it('columnTitle 换掉表头, hideSelectAll 去掉全选框', () => {
    const titled = renderTable({ columnTitle: '勾' });
    expect(titled.container.querySelector('thead .ant-table-selection-column')?.textContent).toBe(
      '勾',
    );

    const hidden = renderTable({ hideSelectAll: true });
    expect(hidden.container.querySelector('thead input')).toBeNull();
  });

  it('列里的 Table.SELECTION_COLUMN 决定勾选列的位置', () => {
    const columns = [
      { title: '名称', dataIndex: 'name', width: 100 },
      Table.SELECTION_COLUMN,
      { title: '编号', dataIndex: 'id', width: 100 },
    ] as TableColumn<Row>[];
    const { container } = render(
      <BaseTable<Row> isOperate={false} columns={columns} dataSource={ROWS} rowSelection={{}} />,
    );

    const cells = container.querySelectorAll('tbody tr.ant-table-row')[0].querySelectorAll('td');
    expect(cells[0].textContent).toBe('甲');
    expect(cells[1].querySelector('input')).toBeTruthy();
  });

  it('selections: 全选所有, 反选当前页, 清空', async () => {
    const onChange = vi.fn();
    const { container } = renderTable({
      onChange,
      selections: true,
      getCheckboxProps: (record) => ({ disabled: record.id === 'd' }),
    });
    const pick = async (text: string) => {
      fireEvent.mouseEnter(container.querySelector('.ant-table-selection-extra span')!);
      fireEvent.click(await screen.findByText(text));
    };

    await pick('Select all data');
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b', 'c'], [ROWS[0], ROWS[1], ROWS[2]], {
      type: 'all',
    });

    fireEvent.click(rowBox(container, 0));
    await pick('Invert current page');
    expect(onChange).toHaveBeenLastCalledWith(['a'], [ROWS[0]], { type: 'invert' });

    await pick('Clear all data');
    expect(onChange).toHaveBeenLastCalledWith([], [], { type: 'none' });
  });

  it('树形加父子联动交还 antd 原生, ref 仍收到勾选', () => {
    const tree: Row[] = [{ id: 'p', name: '父', children: [{ id: 'k', name: '子' }] }];
    const onChange = vi.fn();
    const { container, ref } = renderTable({ checkStrictly: false, onChange }, tree);
    const listener = vi.fn();
    ref.current?.subscribe('selection', listener);

    fireEvent.click(rowBox(container, 0));

    expect(onChange.mock.calls[0][0]).toEqual(['p', 'k']);
    expect(listener).toHaveBeenLastCalledWith(['p', 'k']);
  });

  it('树形默认 (checkStrictly) 走自实现, 展开图标让到业务列', () => {
    const tree: Row[] = [{ id: 'p', name: '父', children: [{ id: 'k', name: '子' }] }];
    const { container } = renderTable({}, tree);

    const cells = container.querySelectorAll('tbody tr.ant-table-row')[0].querySelectorAll('td');
    expect(within(cells[1]).getByRole('button')).toBeTruthy();
  });
});

describe('BaseTable 勾选对照 antd 原生', () => {
  /** 同一串操作: 单击, shift 连选, 全选, 取消全选, 再单击 */
  function run(container: HTMLElement) {
    fireEvent.click(rowBox(container, 0));
    fireEvent.click(rowBox(container, 2), { shiftKey: true });
    fireEvent.click(rowBox(container, 1));
    fireEvent.click(headerBox(container));
    fireEvent.click(headerBox(container));
    fireEvent.click(rowBox(container, 3));
  }

  it('onChange 的 keys 与 info.type 与 antd 一致', () => {
    const getCheckboxProps = (record: Row) => ({ disabled: record.id === 'c' });
    const mine = vi.fn();
    const theirs = vi.fn();

    const a = renderTable({ onChange: mine, getCheckboxProps });
    run(a.container);
    a.unmount();

    const b = render(
      <Table<Row>
        rowKey="id"
        columns={COLUMNS}
        dataSource={ROWS}
        pagination={false}
        rowSelection={{ onChange: theirs, getCheckboxProps }}
      />,
    );
    run(b.container);

    const pick = (fn: typeof mine) =>
      fn.mock.calls.map(([keys, , info]) => [keys as Key[], info.type]);
    expect(pick(mine)).toEqual(pick(theirs));
  });
});
