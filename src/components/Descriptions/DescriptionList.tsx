import type { SizeType } from 'antd/es/config-provider/SizeContext';
import type { CSSProperties, ReactNode } from 'react';
import { Tooltip } from 'antd';
import { eR } from '@south/utils';

/** 一项: 标签 + 值. 值为空时填占位符, 要某一项不出就别把它放进 items */
export interface DescriptionItem {
  /** 标签 */
  label: ReactNode;
  /** 值 */
  value: ReactNode;
  /** 悬浮说明 */
  hint?: string;
}

/**
 * 排列: horizontal 左右两列, 标签列对齐; vertical 名上值下; inline 标签跟值成对, 放不下整对折行
 */
export type DescriptionLayout = 'horizontal' | 'vertical' | 'inline';

/** 对齐 antd SizeType 的字号档位, 直接映射 antd 字体 token */
const SIZE_FONT: Record<NonNullable<SizeType>, string> = {
  small: 'var(--ant-font-size-sm)',
  middle: 'var(--ant-font-size)',
  medium: 'var(--ant-font-size)',
  large: 'var(--ant-font-size-lg)',
};

interface Props {
  items: DescriptionItem[];
  /** 默认 horizontal */
  layout?: DescriptionLayout;
  /** 每行几项, 按行填: horizontal 默认 1; vertical 不传则按宽度自动折行, 各行不对齐; inline 不看 */
  column?: number;
  /** 基准字号, 对齐 antd SizeType; 不传继承所在容器 */
  size?: SizeType;
  /** 标签与值能否折行, 默认标签不折, 值折 */
  wrap?: { label?: boolean; value?: boolean };
}

/**
 * 只读的标签值列表, 三种排列共用一份 items, 间距与冒号按排列写死.
 *
 * 不用 antd Descriptions: 它非描边时标签与值装在同一个单元格里, 行与行之间标签列不对齐;
 * 描边时才拆成两列, 而那套边框与底色在卡片与表格单元格里用不上.
 * @param props - 组件参数
 */
export function DescriptionList({ items, layout = 'horizontal', column, size, wrap }: Props) {
  const labelWrap = wrap?.label ? '' : 'whitespace-nowrap';
  const valueWrap = (wrap?.value ?? true) ? '' : 'whitespace-nowrap';
  const fontSize = size ? SIZE_FONT[size] : undefined;

  if (layout === 'horizontal') {
    const columns = column ?? 1;
    const style: CSSProperties = {
      fontSize,
      gridTemplateColumns: `repeat(${columns}, max-content 1fr)`,
    };
    return (
      <dl className="m-0 grid items-baseline gap-x-4px gap-y-2px tabular-nums" style={style}>
        {items.map(({ label, value, hint }, index) => (
          <div key={index} className="contents">
            <dt className={`flex text-muted ${labelWrap}`}>
              {/* 冒号在 span 外: 两端对齐只撑开标签文字, 冒号各行同列 */}
              <Tooltip title={hint}>
                <span className={`flex-1 [text-align-last:justify] ${hint ? 'cursor-help' : ''}`}>
                  {label}
                </span>
              </Tooltip>
              :
            </dt>
            {/* 列间距只有一个值: 标签与值之间取 4px, 两对之间的差额补在值的右侧 */}
            <dd className={`m-0 ${columns > 1 ? 'pr-12px' : ''} ${valueWrap}`}>{eR(value)}</dd>
          </div>
        ))}
      </dl>
    );
  }

  const vertical = layout === 'vertical';
  const grid = vertical && column;
  const style: CSSProperties | undefined =
    fontSize || grid
      ? {
          fontSize,
          gridTemplateColumns: grid ? `repeat(${column}, minmax(0, 1fr))` : undefined,
        }
      : undefined;

  return (
    <dl
      className={`m-0 gap-x-16px gap-y-4px tabular-nums ${grid ? 'grid' : 'flex flex-wrap'}`}
      style={style}
    >
      {items.map(({ label, value, hint }, index) => (
        <Tooltip key={index} title={hint}>
          <div
            className={`${vertical ? 'flex flex-col leading-tight' : ''} ${hint ? 'cursor-help' : ''}`}
          >
            <dt
              className={`text-muted ${vertical ? '' : 'mr-4px inline'} ${labelWrap}`}
              style={vertical ? { fontSize: '0.85em' } : undefined}
            >
              {label}
            </dt>
            <dd className={`m-0 ${vertical ? '' : 'inline'} ${valueWrap}`}>{eR(value)}</dd>
          </div>
        </Tooltip>
      ))}
    </dl>
  );
}
