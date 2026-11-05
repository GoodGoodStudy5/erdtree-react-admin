export { creteRequest, LOGIN_EXPIRED_MSG } from './createRequest';
export { RequestError } from './requestError';
// 后端信封与拦截器内部的错误形状不外泄, 调用方拿到的是剥好的业务数据
export type {
  BlobDownload,
  CreateRequestConfig,
  CreateRequestOptions,
  RequestInterceptors,
} from './types';
