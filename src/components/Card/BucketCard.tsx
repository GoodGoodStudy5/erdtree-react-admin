import type { ReactNode } from 'react';
import { useId, useState } from 'react';
import { DisclosurePanel, DisclosureToggle } from '../Disclosure';
import { WatchData } from '../WatchData';

/** 外部接管的折叠: 合同组的折叠档跨卡联动, 状态放在卡外的容器里 */
export interface BucketFold {
  /** 订阅这张卡折不折. 必须是具名的 `useXxx` 函数表达式, 见 `WatchData` */
  use: () => boolean;
  /** 翻这一张 */
  toggle: () => void;
}

interface Props {
  /** 桶头: 这一桶是什么 */
  header: ReactNode;
  /** 桶头下的常驻内容, 折起时仍在 */
  fields?: ReactNode;
  /** 警示: 边框与底色换警告色 */
  warn?: boolean;
  /** 外部接管的折叠, 不给时卡内自管且默认展开 */
  fold?: BucketFold;
  /** 卡身: 复杂的关联信息, 折起时藏掉. 不给时桶头不是折叠抓手 */
  children?: ReactNode;
}

/**
 * 一个桶一张卡: 桶头点了折起卡身, 常驻内容与桶头一起留着答「这一桶是什么」.
 * @param props - 组件参数
 */
export function BucketCard(props: Props) {
  const { header, fields, warn, fold, children } = props;
  const [ownFolded, setOwnFolded] = useState(false);
  const bodyId = useId();
  const useOwnFolded = function useOwnFolded() {
    return ownFolded;
  };
  const useFolded = fold?.use ?? useOwnFolded;
  const onToggle = fold?.toggle ?? (() => setOwnFolded((current) => !current));
  const tone = warn ? 'bg-warning-bg' : 'bg-fill-tertiary';
  const foldable = children !== null && children !== undefined;

  return (
    <div
      className={`overflow-hidden rounded-6px border-1 border-solid ${warn ? 'border-warning-border' : 'border-split'}`}
    >
      {foldable ? (
        <WatchData
          use={useFolded}
          render={(folded, content) => (
            <div className={`px-12px py-8px ${tone}`}>
              <DisclosureToggle
                isBlock
                open={!folded}
                onToggle={onToggle}
                label="这一桶"
                controls={bodyId}
              >
                {content}
              </DisclosureToggle>
            </div>
          )}
        >
          {header}
        </WatchData>
      ) : (
        <div className={`px-12px py-8px ${tone}`}>{header}</div>
      )}
      {fields ? (
        <div className={`border-t-1 border-t-split border-t-dashed px-12px py-6px ${tone}`}>
          {fields}
        </div>
      ) : null}
      {foldable ? (
        <WatchData
          use={useFolded}
          render={(folded, content) => (
            <DisclosurePanel open={!folded} id={bodyId}>
              {content}
            </DisclosurePanel>
          )}
        >
          {children}
        </WatchData>
      ) : null}
    </div>
  );
}
