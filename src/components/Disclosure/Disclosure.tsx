import type { ReactNode } from 'react';

interface ToggleProps {
  /** 是否展开 */
  open: boolean;
  /** 点了翻转 */
  onToggle: () => void;
  /** 管的是谁, 拼进悬浮提示: 「展开」/「折起」+ label */
  label: string;
  /** 被开合的面板 id. 面板不归自己渲染时 (如 antd 展开行) 不给 */
  controls?: string;
  /** 占满整行, 图标在左. 缺省行内链接色, 图标跟在文字后 */
  isBlock?: boolean;
  /** 抓手上显示的内容 */
  children: ReactNode;
}

/**
 * 开合抓手 (WAI-ARIA Disclosure).
 *
 * 不用原生 `<button>`: 桶头里有可点的发票号, 按钮里不许再嵌交互元素.
 * @param props - 组件参数
 */
export function DisclosureToggle(props: ToggleProps) {
  const { open, onToggle, label, controls, isBlock, children } = props;
  const icon = open ? '▾' : '▸';

  return (
    <span
      role="button"
      tabIndex={0}
      aria-expanded={open}
      aria-controls={controls}
      title={`${open ? '折起' : '展开'}${label}`}
      onClick={onToggle}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onToggle();
      }}
      className={isBlock ? 'flex cursor-pointer items-start gap-6px' : 'cursor-pointer text-link'}
    >
      {isBlock ? (
        <>
          <span className="w-10px shrink-0 text-10px text-muted leading-20px">{icon}</span>
          <span className="min-w-0 flex-1">{children}</span>
        </>
      ) : (
        <>
          {children}
          <span className="ml-2px text-10px">{icon}</span>
        </>
      )}
    </span>
  );
}

/**
 * 开合面板: 一律挂载, 折起只藏不卸, 不留懒建的口子.
 * @param props - 组件参数
 */
export function DisclosurePanel(props: { open: boolean; id?: string; children: ReactNode }) {
  const { open, id, children } = props;

  return (
    <div id={id} style={{ display: open ? undefined : 'none' }}>
      {children}
    </div>
  );
}
