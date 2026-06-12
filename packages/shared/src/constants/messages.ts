export const ERROR_MESSAGES = {
  ROOM_NOT_FOUND: '房间不存在',
  ROOM_FULL: '房间人数已满',
  ROOM_ENDED: '房间已结束',
  NOT_ROOM_OWNER: '仅房主可执行此操作',
  ALREADY_IN_ROOM: '您已在房间中',
  NOT_IN_ROOM: '您不在此房间中',
  INVALID_VIDEO_URL: '无效的视频链接',
  AUTH_REQUIRED: '请先登录',
  TOKEN_EXPIRED: '登录已过期，请重新登录',
  INVALID_CREDENTIALS: '用户名或密码错误',
  USERNAME_TAKEN: '用户名已被占用',
  SYNC_FAILED: '同步失败，正在重试',
  NETWORK_ERROR: '网络连接异常',
} as const;

export const SUCCESS_MESSAGES = {
  ROOM_CREATED: '房间创建成功',
  ROOM_JOINED: '已加入房间',
  ROOM_LEFT: '已离开房间',
  MEMBER_KICKED: '已将成员移出房间',
  VIDEO_SET: '视频设置成功',
} as const;
