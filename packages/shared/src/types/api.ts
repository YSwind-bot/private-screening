// 通用 API 响应
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

// 分页请求
export interface PaginationQuery {
  page?: number;
  limit?: number;
}

// 分页响应
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

// TRTC Token 响应
export interface TRTCTokenResponse {
  appId: number;
  userId: string;
  userSig: string;
  roomId: string;
  expireTime: number;
}

// 认证响应
export interface AuthResponse {
  token: string;
  user: {
    id: string;
    username: string;
  };
}
