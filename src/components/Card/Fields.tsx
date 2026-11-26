import type { ReactNode } from 'react';
import { Tooltip } from 'antd';

/** 一个格子: 名 + 值. 值为 null 这一格不出现 */
export interface FieldItem {
  label: ReactNode;
  value: ReactNode;
  hint?: string;
}

/**
 * 一组格子, 名上值下: 名 10px 灰字压在值上面.
 * @param props - 组件参数
 */
export function Fields(props: { items: FieldItem[] }) {
  const { items } = props;
  const shown = items.filter((item) => item.value !== null && item.value !== undefined);
  if (shown.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-x-16px gap-y-4px">
      {shown.map((item, index) => {
        const cell = (
          <div className={`flex flex-col leading-tight ${item.hint ? 'cursor-help' : ''}`}>
            <span className="text-10px text-muted">{item.label}</span>
            <span className="text-12px">{item.value}</span>
          </div>
        );
        return item.hint ? (
          <Tooltip key={index} title={item.hint}>
            {cell}
          </Tooltip>
        ) : (
          <div key={index}>{cell}</div>
        );
      })}
    </div>
  );
}
