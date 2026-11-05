/** 用户主动中止. 与 fetch / AbortController 同名, 全局异常兜底只认这个名字放行 */
export function createAbortError() {
  return new DOMException('已取消', 'AbortError');
}

/**
 * 是否用户主动中止: 它中断调用链, 但不是故障, 不记日志不上报.
 * @param error - 捕获到的异常
 */
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
