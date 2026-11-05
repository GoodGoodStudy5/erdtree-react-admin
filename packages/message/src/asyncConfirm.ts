import type { ModalFuncProps } from 'antd';
import { createAbortError } from './abortError';
import { modal } from './StaticMessage';

/**
 * 二次确认: 点确定给 onOk 的结果; 取消或关掉以 AbortError 拒绝, 调用方不接, 调用链就此中断.
 *
 * onOk 返回 Promise 时确定按钮转圈, 结束才关框; 失败则框不关、不 reject, 留给用户重试或取消.
 * @param props - 原样透传给 `modal.confirm`, 结局两支除外
 * @param onOk - 点确定后执行的动作
 */
export function asyncConfirm<T = void>(
  props: Omit<ModalFuncProps, 'onOk' | 'onCancel'>,
  onOk?: () => T | PromiseLike<T>,
): Promise<Awaited<T>> {
  return new Promise((resolve, reject) => {
    modal.confirm({
      ...props,
      onOk: async () => {
        resolve((await onOk?.()) as Awaited<T>);
      },
      onCancel: () => reject(createAbortError()),
    });
  });
}
