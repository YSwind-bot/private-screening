/**
 * RTC 生命周期管理 Hook
 * 管理 TRTCAdapter 的初始化、进房、推流、退房等完整生命周期
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { createTRTCAdapter, type IRTCAdapter } from '../services/trtc/TRTCAdapter';

interface UseTRTCReturn {
  adapter: IRTCAdapter | null;
  localStream: MediaStream | null;
  remoteStreams: Map<string, MediaStream>;
  audioEnabled: boolean;
  videoEnabled: boolean;
  joinRoom: (appId: number, userId: string, userSig: string) => Promise<void>;
  leaveRoom: () => Promise<void>;
  toggleVideo: () => void;
  toggleAudio: () => void;
}

export function useTRTC(roomId: string | null): UseTRTCReturn {
  const [adapter, setAdapter] = useState<IRTCAdapter | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const adapterRef = useRef<IRTCAdapter | null>(null);
  // 用 ref 持有最新值，避免 toggleAudio/toggleVideo 闭包捕获过期 state 导致 toggle 失效
  const audioEnabledRef = useRef(false);
  const videoEnabledRef = useRef(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  // 防止快速点击造成的并发 toggle
  const togglingAudioRef = useRef(false);
  const togglingVideoRef = useRef(false);

  // 同步状态到 ref
  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
  }, [audioEnabled]);
  useEffect(() => {
    videoEnabledRef.current = videoEnabled;
  }, [videoEnabled]);
  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  // 初始化 + 进房
  const joinRoom = useCallback(async (appId: number, userId: string, userSig: string) => {
    try {
      const rtcAdapter = createTRTCAdapter();

      // 注册事件监听
      rtcAdapter.on('localStreamPublished', (data: { stream: MediaStream | null }) => {
        localStreamRef.current = data.stream;
        setLocalStream(data.stream);
      });

      rtcAdapter.on('localStreamUnpublished', () => {
        localStreamRef.current = null;
        setLocalStream(null);
      });

      rtcAdapter.on('remoteStreamAdded', (data: { userId: string; stream: MediaStream }) => {
        setRemoteStreams((prev) => {
          const next = new Map(prev);
          next.set(data.userId, data.stream);
          return next;
        });
      });

      // 初始化 SDK
      await rtcAdapter.init({ appId });

      // 进房
      await rtcAdapter.joinRoom({
        roomId: roomId || 'default',
        userId,
        userSig,
      });

      adapterRef.current = rtcAdapter;
      setAdapter(rtcAdapter);
      console.log('[useTRTC] Joined room successfully');
    } catch (err) {
      console.error('[useTRTC] Failed to join room:', err);
      throw err;
    }
  }, [roomId]);

  // 开启/关闭摄像头 - 用 ref 读取最新状态保证 toggle 始终基于真实当前值
  const toggleVideo = useCallback(async () => {
    const rtcAdapter = adapterRef.current;
    if (!rtcAdapter) {
      console.warn('[useTRTC] toggleVideo called but adapter not ready');
      return;
    }
    if (togglingVideoRef.current) return;
    togglingVideoRef.current = true;

    try {
      const currentVideo = videoEnabledRef.current;
      const currentStream = localStreamRef.current;
      if (currentVideo) {
        // 关闭摄像头
        rtcAdapter.muteLocalVideo();
        videoEnabledRef.current = false;
        setVideoEnabled(false);
      } else {
        // 开启摄像头
        if (!currentStream) {
          // 尚未推流，先发布本地流
          const stream = await rtcAdapter.publishLocalStream({
            audio: audioEnabledRef.current,
            video: true,
          });
          if (stream) {
            // 推流成功，更新 ref 和 state
            localStreamRef.current = stream;
            setLocalStream(stream);
            videoEnabledRef.current = true;
            setVideoEnabled(true);
          } else {
            // 推流返回 null（getUserMedia 失败），保持关闭状态
            console.warn('[useTRTC] publishLocalStream returned null, video stays off');
            videoEnabledRef.current = false;
            setVideoEnabled(false);
          }
        } else {
          // 已有流，取消视频静音
          rtcAdapter.unmuteLocalVideo();
          videoEnabledRef.current = true;
          setVideoEnabled(true);
        }
      }
    } catch (err) {
      console.error('[useTRTC] Toggle video failed:', err);
      // 出错时重置状态，避免卡死
      videoEnabledRef.current = false;
      setVideoEnabled(false);
    } finally {
      togglingVideoRef.current = false;
    }
  }, []);

  // 开启/关闭麦克风 - 同样用 ref 读取最新状态
  const toggleAudio = useCallback(async () => {
    const rtcAdapter = adapterRef.current;
    if (!rtcAdapter) {
      console.warn('[useTRTC] toggleAudio called but adapter not ready');
      return;
    }
    if (togglingAudioRef.current) return;
    togglingAudioRef.current = true;

    try {
      const currentAudio = audioEnabledRef.current;
      const currentStream = localStreamRef.current;
      if (currentAudio) {
        // 关闭麦克风
        rtcAdapter.muteLocalAudio();
        audioEnabledRef.current = false;
        setAudioEnabled(false);
      } else {
        // 开启麦克风
        if (!currentStream) {
          // 尚未推流，先发布本地流
          const stream = await rtcAdapter.publishLocalStream({
            audio: true,
            video: videoEnabledRef.current,
          });
          if (stream) {
            // 推流成功，更新 ref 和 state
            localStreamRef.current = stream;
            setLocalStream(stream);
            audioEnabledRef.current = true;
            setAudioEnabled(true);
          } else {
            // 推流返回 null（getUserMedia 失败），保持关闭状态
            console.warn('[useTRTC] publishLocalStream returned null, audio stays off');
            audioEnabledRef.current = false;
            setAudioEnabled(false);
          }
        } else {
          rtcAdapter.unmuteLocalAudio();
          audioEnabledRef.current = true;
          setAudioEnabled(true);
        }
      }
    } catch (err) {
      console.error('[useTRTC] Toggle audio failed:', err);
      // 出错时重置状态，避免卡死
      audioEnabledRef.current = false;
      setAudioEnabled(false);
    } finally {
      togglingAudioRef.current = false;
    }
  }, []);

  // 离房 + 清理
  const leaveRoom = useCallback(async () => {
    const rtcAdapter = adapterRef.current;
    if (!rtcAdapter) return;

    try {
      await rtcAdapter.unpublishLocalStream();
      await rtcAdapter.leaveRoom();
    } catch (err) {
      console.warn('[useTRTC] Leave room error:', err);
    }

    adapterRef.current = null;
    setAdapter(null);
    localStreamRef.current = null;
    setLocalStream(null);
    setRemoteStreams(new Map());
    audioEnabledRef.current = false;
    setAudioEnabled(false);
    videoEnabledRef.current = false;
    setVideoEnabled(false);
    console.log('[useTRTC] Left room and cleaned up');
  }, []);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      const rtcAdapter = adapterRef.current;
      if (rtcAdapter) {
        rtcAdapter.destroy().catch((err) => {
          console.warn('[useTRTC] Destroy error on unmount:', err);
        });
        adapterRef.current = null;
      }
    };
  }, []);

  return {
    adapter,
    localStream,
    remoteStreams,
    audioEnabled,
    videoEnabled,
    joinRoom,
    leaveRoom,
    toggleVideo,
    toggleAudio,
  };
}
