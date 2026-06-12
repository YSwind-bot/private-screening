export const ROOM_STATUS = {
  WAITING: 'waiting',
  PLAYING: 'playing',
  PAUSED: 'paused',
  ENDED: 'ended',
} as const;

export const MAX_ROOM_MEMBERS = 10;

export const SYNC_THRESHOLD_MS = 500;        // 同步偏差阈值
export const NTP_CALIBRATION_INTERVAL = 30000; // NTP 校准间隔（30s）
export const SYNC_CHECK_INTERVAL = 10000;    // 同步检查间隔（10s）
export const RECONNECT_TIMEOUT = 60000;      // 断线超时（60s）

export const VIDEO_FORMATS = ['mp4', 'webm', 'ogg', 'mkv'] as const;
export const MAX_VIDEO_SIZE_MB = 2048;       // 2GB 上限
