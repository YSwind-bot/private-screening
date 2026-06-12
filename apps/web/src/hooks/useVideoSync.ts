/**
 * 视频同步核心 Hook（Master-Slave 模式）
 *
 * 工作原理：
 * - Master（房主）：在播放/暂停/跳转时发送同步信令
 * - Slave（成员）：接收信令并执行同步，使用 NTP 校准补偿网络延迟
 * - Slave 每 10s 检查一次偏差，超过 500ms 强制对齐
 */

import { useCallback, useEffect, useRef } from 'react';
import { useRoomStore } from '../stores/useRoomStore';
import { useVideoStore } from '../stores/useVideoStore';
import { ntpSync } from '../utils/ntp';
import { roomApi } from '../services/roomApi';
import type { ITIMAdapter } from '../services/tim/TIMAdapter';
import type { PlaybackControlMessage } from '@private-screening/shared';

/** 同步偏差阈值（毫秒） */
const SYNC_THRESHOLD_MS = 500;

/** 同步检查间隔（毫秒） */
const SYNC_CHECK_INTERVAL = 10000;

interface UseVideoSyncOptions {
  timAdapter: ITIMAdapter | null;
  roomId: string;
  isOwner: boolean;
}

export function useVideoSync({ timAdapter, roomId, isOwner }: UseVideoSyncOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSyncNonce = useRef<string>('');
  const { setPlaying, setPlaybackTime } = useVideoStore();

  /**
   * Master: 发送同步信令
   * @param action 播放动作（play / pause / seek / set_video）
   * @param time 当前播放时间（毫秒）
   */
  const sendSyncSignal = useCallback(
    (action: string, time: number) => {
      if (!isOwner || !timAdapter) return;

      const nonce = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const message: PlaybackControlMessage = {
        type: 'playback_control',
        action: action as PlaybackControlMessage['action'],
        time,
        at: ntpSync.now(),
        nonce,
        roomId,
        senderId: useRoomStore.getState().roomId || 'master',
      };

      timAdapter.sendCustomMessage(roomId, {
        businessID: 'sync_control',
        data: message,
      });

      // 同时更新服务端同步状态
      roomApi.updateRoomSyncState(roomId, {
        playbackTime: time,
        isPlaying: action === 'play',
        lastSyncAt: Date.now(),
      }).catch((err) => {
        console.warn('[VideoSync] Failed to update server sync state:', err);
      });
    },
    [isOwner, timAdapter, roomId],
  );

  /**
   * Slave: 接收并执行同步信令
   */
  const handleSyncMessage = useCallback(
    (message: PlaybackControlMessage) => {
      if (isOwner) return; // Master 不处理自己的信令（或回环信令）
      if (message.nonce === lastSyncNonce.current) return; // 去重
      if (message.roomId !== roomId) return; // 忽略其他房间的信令

      lastSyncNonce.current = message.nonce;

      const video = videoRef.current;
      if (!video) return;

      // 计算网络延迟补偿
      const networkDelay = ntpSync.now() - message.at;
      const compensatedDelay = Math.max(0, networkDelay); // 延迟不可能为负

      switch (message.action) {
        case 'play': {
          const targetTime = (message.time + compensatedDelay) / 1000;
          video.currentTime = targetTime;
          video.play().catch(() => {
            console.warn('[VideoSync] Auto-play blocked by browser');
          });
          setPlaying(true);
          setPlaybackTime(targetTime * 1000);
          console.log(`[VideoSync] Slave synced: play at ${targetTime.toFixed(2)}s, delay: ${compensatedDelay}ms`);
          break;
        }
        case 'pause': {
          video.pause();
          const targetTime = message.time / 1000;
          video.currentTime = targetTime;
          setPlaying(false);
          setPlaybackTime(message.time);
          console.log(`[VideoSync] Slave synced: pause at ${targetTime.toFixed(2)}s`);
          break;
        }
        case 'seek': {
          const targetTime = (message.time + compensatedDelay) / 1000;
          video.currentTime = targetTime;
          setPlaybackTime(targetTime * 1000);
          console.log(`[VideoSync] Slave synced: seek to ${targetTime.toFixed(2)}s, delay: ${compensatedDelay}ms`);
          break;
        }
        case 'set_video': {
          // set_video 由上层处理（需要更新 videoUrl）
          console.log('[VideoSync] Received set_video signal, time:', message.time);
          break;
        }
        default: {
          console.warn('[VideoSync] Unknown sync action:', message.action);
        }
      }
    },
    [isOwner, roomId, setPlaying, setPlaybackTime],
  );

  /**
   * 定期同步检查（Slave 每 10s 检查一次偏差）
   * 如果偏差 > 500ms，强制对齐到服务器同步状态
   */
  useEffect(() => {
    if (isOwner || !roomId) return;

    const interval = setInterval(async () => {
      const video = videoRef.current;
      if (!video) return;

      try {
        const syncState = await roomApi.getRoomSyncState(roomId);
        const serverPlaybackTime = syncState.playbackTime;
        const localPlaybackTime = video.currentTime * 1000;
        const deviation = Math.abs(localPlaybackTime - serverPlaybackTime);

        if (deviation > SYNC_THRESHOLD_MS) {
          // 偏差超过阈值，强制对齐
          console.warn(
            `[VideoSync] Deviation ${deviation.toFixed(0)}ms exceeds threshold ${SYNC_THRESHOLD_MS}ms, forcing sync`,
          );
          video.currentTime = serverPlaybackTime / 1000;
          setPlaybackTime(serverPlaybackTime);

          if (syncState.isPlaying && video.paused) {
            video.play().catch(() => {
              console.warn('[VideoSync] Auto-play blocked during forced sync');
            });
            setPlaying(true);
          } else if (!syncState.isPlaying && !video.paused) {
            video.pause();
            setPlaying(false);
          }
        }
      } catch (err) {
        console.warn('[VideoSync] Periodic sync check failed:', err);
      }
    }, SYNC_CHECK_INTERVAL);

    return () => clearInterval(interval);
  }, [isOwner, roomId, setPlaying, setPlaybackTime]);

  /**
   * 注册 TIM 消息监听，将同步信令消息转发到 handleSyncMessage
   */
  useEffect(() => {
    if (!timAdapter) return;

    const onMessage = (messages: any[]) => {
      for (const msg of messages) {
        // 只处理自定义消息中的同步信令
        if (msg.type === 'custom' && msg.data?.businessID === 'sync_control') {
          handleSyncMessage(msg.data.data as PlaybackControlMessage);
        }
      }
    };

    timAdapter.onMessageReceived(onMessage);

    // 注意：ITIMAdapter 的 onMessageRegistered 是全局注册
    // 清理在 useTIM hook 中处理（TIM 实例销毁时统一清理）
  }, [timAdapter, handleSyncMessage]);

  return {
    videoRef,
    sendSyncSignal,
    handleSyncMessage,
  };
}
