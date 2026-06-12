/**
 * IM 生命周期管理 Hook
 * 管理 TIMAdapter 的初始化、登录、群组、消息收发等完整生命周期
 * 区分文本消息和同步信令，文本消息更新 chatStore，同步信令交给 useVideoSync 处理
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { createTIMAdapter, type ITIMAdapter, type TIMMessage } from '../services/tim/TIMAdapter';
import { useChatStore } from '../stores/useChatStore';
import { useUserStore } from '../stores/useUserStore';

/** 同步信令回调类型 */
export type SyncSignalCallback = (message: TIMMessage) => void;

interface UseTIMReturn {
  adapter: ITIMAdapter | null;
  connected: boolean;
  connect: (appId: number, userId: string, userSig: string) => Promise<void>;
  disconnect: () => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
  sendCustomSignal: (data: any) => Promise<void>;
  /** 注册同步信令回调（由 useVideoSync 使用） */
  onSyncSignal: (callback: SyncSignalCallback) => void;
}

export function useTIM(roomId: string | null): UseTIMReturn {
  const [adapter, setAdapter] = useState<ITIMAdapter | null>(null);
  const [connected, setConnected] = useState(false);
  const adapterRef = useRef<ITIMAdapter | null>(null);
  const syncSignalCallbacks = useRef<Set<SyncSignalCallback>>(new Set());
  const { addMessage } = useChatStore();
  const { userId: currentUserId, username: currentUsername } = useUserStore();
  const roomIdRef = useRef(roomId);
  roomIdRef.current = roomId;

  // 初始化 + 登录 + 加入群组
  const connect = useCallback(async (appId: number, userId: string, userSig: string) => {
    try {
      const timAdapter = createTIMAdapter();

      // 初始化 SDK
      await timAdapter.init({ appId });

      // 注册消息监听（区分文本消息和同步信令）
      timAdapter.onMessageReceived((messages: TIMMessage[]) => {
        for (const msg of messages) {
          if (msg.type === 'text') {
            // 文本消息 → 更新 chatStore
            addMessage({
              id: `tim_${msg.timestamp}_${Math.random().toString(36).slice(2, 8)}`,
              userId: msg.from,
              username: msg.from === userId ? (currentUsername || '我') : msg.from,
              content: msg.text,
              timestamp: msg.timestamp,
            });
          } else if (msg.type === 'custom') {
            // 自定义消息 → 检查是否为同步信令
            if (msg.data?.businessID === 'sync_control') {
              // 同步信令 → 通知 useVideoSync
              syncSignalCallbacks.current.forEach((cb) => {
                try {
                  cb(msg);
                } catch (err) {
                  console.error('[useTIM] Sync signal callback error:', err);
                }
              });
            } else if (msg.data?.businessID === 'room_event') {
              // 房间事件 → 后续扩展
              console.log('[useTIM] Room event received:', msg.data);
            } else {
              console.log('[useTIM] Unknown custom message:', msg.data);
            }
          }
        }
      });

      // 登录
      await timAdapter.login({ userId, userSig });

      // 加入群组
      const currentRoomId = roomIdRef.current;
      if (currentRoomId) {
        await timAdapter.joinGroup(currentRoomId);
      }

      adapterRef.current = timAdapter;
      setAdapter(timAdapter);
      setConnected(true);
      console.log('[useTIM] Connected and joined group');
    } catch (err) {
      console.error('[useTIM] Connect failed:', err);
      setConnected(false);
      throw err;
    }
  }, [addMessage, currentUsername]);

  // 发送文字消息
  const sendMessage = useCallback(async (text: string) => {
    const timAdapter = adapterRef.current;
    const currentRoomId = roomIdRef.current;
    if (!timAdapter || !currentRoomId) return;

    try {
      await timAdapter.sendTextMessage(currentRoomId, text);

      // 同时更新本地 chatStore（保证自己发送的消息也出现在聊天面板）
      if (currentUserId && currentUsername) {
        addMessage({
          id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          userId: currentUserId,
          username: currentUsername,
          content: text,
          timestamp: Date.now(),
        });
      }
    } catch (err) {
      console.error('[useTIM] Send message failed:', err);
    }
  }, [addMessage, currentUserId, currentUsername]);

  // 发送自定义信令
  const sendCustomSignal = useCallback(async (data: any) => {
    const timAdapter = adapterRef.current;
    const currentRoomId = roomIdRef.current;
    if (!timAdapter || !currentRoomId) return;

    try {
      await timAdapter.sendCustomMessage(currentRoomId, data);
    } catch (err) {
      console.error('[useTIM] Send custom signal failed:', err);
    }
  }, []);

  // 离开群组 + 登出
  const disconnect = useCallback(async () => {
    const timAdapter = adapterRef.current;
    if (!timAdapter) return;

    try {
      const currentRoomId = roomIdRef.current;
      if (currentRoomId) {
        await timAdapter.leaveGroup(currentRoomId);
      }
      await timAdapter.logout();
    } catch (err) {
      console.warn('[useTIM] Disconnect error:', err);
    }

    adapterRef.current = null;
    setAdapter(null);
    setConnected(false);
    syncSignalCallbacks.current.clear();
    console.log('[useTIM] Disconnected');
  }, []);

  // 注册同步信令回调
  const onSyncSignal = useCallback((callback: SyncSignalCallback) => {
    syncSignalCallbacks.current.add(callback);
  }, []);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      const timAdapter = adapterRef.current;
      if (timAdapter) {
        timAdapter.destroy().catch((err) => {
          console.warn('[useTIM] Destroy error on unmount:', err);
        });
        adapterRef.current = null;
      }
      syncSignalCallbacks.current.clear();
    };
  }, []);

  return {
    adapter,
    connected,
    connect,
    disconnect,
    sendMessage,
    sendCustomSignal,
    onSyncSignal,
  };
}
