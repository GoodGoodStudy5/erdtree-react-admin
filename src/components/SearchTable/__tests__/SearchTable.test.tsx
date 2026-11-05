import type { QueryFetcher, QueryStore } from '../store/queryStore';
import type { SearchTableStore } from '../SearchTable';
import type { TableState } from '../../Table';
import type { BaseSearchList } from '#/form';
import type { Key } from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { Activity, createRef, useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useSliceWatch } from '../../SliceStore';
import { SearchTable } from '../SearchTable';

interface Row {
  id: string;
}

const LIST: BaseSearchList[] = [{ label: '单号', name: 'no', component: 'Input' }];
const COLUMNS: TableColumn<Row>[] = [{ title: '单号', dataIndex: 'id' }];

describe('SearchTable', () => {
  /**
   * keepalive 切页走的就是这条路: `Activity` 藏起页面时跑 effect 的 cleanup, 而组件的 state
   * 保留 —— 于是「在 cleanup 里销毁 store」会留下一个再也复活不了的空壳。
   */
  it('被 Activity 藏过再回来, store 照样接指令', async () => {
    const fetchPage = vi.fn(async () => ({ items: [], total: 0 })) as unknown as QueryFetcher<Row>;
    const ref = createRef<QueryStore<Row>>();
    const view = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <SearchTable ref={ref} manual searchList={LIST} columns={COLUMNS} fetchPage={fetchPage} />
      </Activity>
    );

    const { rerender } = render(view('visible'));

    rerender(view('hidden'));
    rerender(view('visible'));
    ref.current?.reload();

    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(1));
  });

  it('ref 上并着查询与勾选: 两边的片都能读, 两边的动词都在', async () => {
    const rows: Row[] = [{ id: 'a' }, { id: 'b' }];
    const fetchPage = vi.fn(async () => ({
      items: rows,
      total: 2,
    })) as unknown as QueryFetcher<Row>;
    const ref = createRef<SearchTableStore<Row>>();
    const { container } = render(
      <SearchTable
        ref={ref}
        searchList={LIST}
        columns={COLUMNS}
        fetchPage={fetchPage}
        baseTableProps={{ rowSelection: {} }}
      />,
    );
    await waitFor(() =>
      expect(container.querySelectorAll('tbody tr.ant-table-row')).toHaveLength(2),
    );

    fireEvent.click(container.querySelectorAll('tbody tr.ant-table-row input')[1]);
    expect(ref.current?.get('selection')).toEqual(['b']);
    expect(ref.current?.get('result').items).toBe(rows);

    act(() => ref.current?.clearSelection());
    expect(ref.current?.get('selection')).toEqual([]);
    ref.current?.reload();
    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2));
  });

  it('useSliceWatch: 每次勾选都回调且闭包最新, 卸载后不再回调', async () => {
    const rows: Row[] = [{ id: 'a' }, { id: 'b' }];
    const fetchPage = vi.fn(async () => ({
      items: rows,
      total: 2,
    })) as unknown as QueryFetcher<Row>;
    const seen: [Key[], number][] = [];

    function Page() {
      const ref = useRef<SearchTableStore<Row>>(null);
      const [round, setRound] = useState(0);
      useSliceWatch<TableState, 'selection'>(ref, 'selection', (keys) => seen.push([keys, round]));
      return (
        <>
          <button onClick={() => setRound((n) => n + 1)}>next</button>
          <SearchTable
            ref={ref}
            searchList={LIST}
            columns={COLUMNS}
            fetchPage={fetchPage}
            baseTableProps={{ rowSelection: {} }}
          />
        </>
      );
    }

    const { container, getByText, unmount } = render(<Page />);
    await waitFor(() =>
      expect(container.querySelectorAll('tbody tr.ant-table-row')).toHaveLength(2),
    );
    const box = (n: number) => container.querySelectorAll('tbody tr.ant-table-row input')[n];

    fireEvent.click(box(0));
    fireEvent.click(getByText('next'));
    fireEvent.click(box(1));
    expect(seen).toEqual([
      [['a'], 0],
      [['a', 'b'], 1],
    ]);

    unmount();
    expect(seen).toHaveLength(2);
  });
});
