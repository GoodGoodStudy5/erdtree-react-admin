import type { ProgressProps } from 'antd';
import type { ReactNode } from 'react';
import { Progress } from 'antd';

interface Props extends ProgressProps {
  /** [已完成, 总数]: 比例与满否由它算 */
  value: [number, number];
  /** 数字的写法, 缺省 `String` */
  fmt?: (value: number) => ReactNode;
  /** 整行替换缺省的 `已完成 / 总数`; 给了它 `fmt` 不再起作用 */
  caption?: ReactNode;
  /** 追加在说明下方, 与 `caption` 并存 */
  extra?: ReactNode;
}

/**
 * 条形进度, 说明放在条下方. 比例与满了的成功色由 `value` 算出, antd 的同名参数传了就以传的为准.
 *
 * 不用 antd 自带的数值位: 放条右时文字宽度挤短条身, 多条上下对不齐; 放条内要加粗条身, 且完成为 0 时没有位置.
 * @param props - 组件参数, 其余原样交给 antd `Progress`
 */
export function CaptionedProgress(props: Props) {
  const { value, fmt = String, caption, extra, ...rest } = props;
  const [done, total] = value;

  return (
    <span className="flex flex-col">
      <Progress
        percent={total > 0 ? Math.min(100, (done / total) * 100) : 0}
        status={done >= total ? 'success' : 'normal'}
        showInfo={false}
        {...rest}
      />
      <span className="flex flex-col text-sub tabular-nums">
        <span>
          {caption ?? (
            <>
              {fmt(done)} / {fmt(total)}
            </>
          )}
        </span>
        {extra ? <span>{extra}</span> : null}
      </span>
    </span>
  );
}
