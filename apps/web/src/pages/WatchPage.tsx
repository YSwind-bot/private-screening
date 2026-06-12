import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useRoomStore, type RoomMember } from '../stores/useRoomStore';
import { useVideoStore } from '../stores/useVideoStore';
import { useChatStore, type ChatMessage } from '../stores/useChatStore';
import { useUserStore } from '../stores/useUserStore';
import { roomApi } from '../services/roomApi';
import { ntpSync } from '../utils/ntp';
import VideoPlayer from '../components/VideoPlayer';
import PlaybackControls from '../components/PlaybackControls';
import ChatPanel from '../components/ChatPanel';
import MemberList from '../components/MemberList';
import RTCControls from '../components/RTCControls';
import RTCVideoGrid from '../components/RTCVideoGrid';
import { useTRTC } from '../hooks/useTRTC';
import { useTIM } from '../hooks/useTIM';
import { useVideoSync } from '../hooks/useVideoSync';
import type { TIMMessage } from '../services/tim/TIMAdapter';
import type { PlaybackControlMessage } from '@private-screening/shared';

/** 轮询间隔（毫秒） */
const MEMBERS_POLL_INTERVAL = 5000;
const MESSAGES_POLL_INTERVAL = 2000;
const SYNC_POLL_INTERVAL = 3000;

const WatchPage: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { userId, username } = useUserStore();
  const { roomName, members, isOwner, setRoom, setMembers, removeMember, reset: resetRoom } = useRoomStore();
  const { videoUrl, setVideo, reset: resetVideo } = useVideoStore();
  const { clearMessages } = useChatStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sidebarTab, setSidebarTab] = useState<'rtc' | 'members' | 'chat'>('chat');
  const initRef = useRef(false);
  const lastMsgTimestampRef = useRef(0);

  // SDK hooks
  const trtc = useTRTC(roomId || null);
  const tim = useTIM(roomId || null);
  const videoSync = useVideoSync({
    timAdapter: tim.adapter,
    roomId: roomId || '',
    isOwner,
  });

  // 注册 TIM 同步信令回调
  useEffect(() => {
    tim.onSyncSignal((msg: TIMMessage) => {
      if (msg.type === 'custom' && msg.data?.businessID === 'sync_control') {
        videoSync.handleSyncMessage(msg.data.data as PlaybackControlMessage);
      }
    });
  }, [tim, videoSync]);

  // 进入房间 + SDK 初始化
  useEffect(() => {
    if (!roomId || !userId) {
      navigate('/login');
      return;
    }

    if (initRef.current) return;
    initRef.current = true;

    const initRoom = async () => {
      try {
        setLoading(true);

        // 1. NTP 校准
        try {
          const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
          await ntpSync.calibrate(apiBase);
          console.log('[WatchPage] NTP calibrated, offset:', ntpSync.getOffset(), 'ms');
        } catch (ntpErr) {
          console.warn('[WatchPage] NTP calibration failed, proceeding without it:', ntpErr);
        }

        // 2. 加入房间
        await roomApi.joinRoom(roomId);

        // 3. 获取完整房间信息
        const room = await roomApi.getRoomDetail(roomId);
        setRoom(room);

        // 设置同步状态中的视频
        if (room.syncState?.videoUrl) {
          setVideo(room.syncState.videoUrl, '');
        }

        // 3. 获取 TRTC Token
        let trtcToken: { appId: number; userId: string; userSig: string } | null = null;
        try {
          trtcToken = await roomApi.getTRTCToken(roomId);
          console.log('[WatchPage] TRTC Token acquired, appId:', trtcToken.appId);
        } catch {
          console.warn('[WatchPage] TRTC Token 获取失败，视频通话不可用');
        }

        // 4. 连接 TIM + 加入群组
        if (trtcToken) {
          try {
            await tim.connect(trtcToken.appId, trtcToken.userId, trtcToken.userSig);
            console.log('[WatchPage] TIM connected and joined group');
          } catch (timErr) {
            console.warn('[WatchPage] TIM 连接失败，聊天和同步不可用:', timErr);
          }

          // 5. 连接 TRTC + 进入房间
          try {
            await trtc.joinRoom(trtcToken.appId, trtcToken.userId, trtcToken.userSig);
            console.log('[WatchPage] TRTC connected and joined room');
          } catch (trtcErr) {
            console.warn('[WatchPage] TRTC 连接失败，视频通话不可用:', trtcErr);
          }
        }

        // 6. 不再手动添加自己，后续轮询 useEffect 会从后端拉取完整成员列表
      } catch (err: any) {
        const msg = err?.response?.data?.error?.message || '加入房间失败';
        setError(msg);
      } finally {
        setLoading(false);
      }
    };

    initRoom();

    return () => {
      // cleanup
    };
  }, [roomId, userId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 轮询：成员列表（每 5s）
  useEffect(() => {
    if (!roomId || !userId) return;
    let cancelled = false;

    const fetchMembers = async () => {
      try {
        const list = await roomApi.getRoomMembers(roomId);
        if (cancelled) return;
        const mapped: RoomMember[] = list.map((m) => ({
          id: m.id,
          roomId: m.roomId,
          userId: m.userId,
          // 当前用户 fallback 到 userStore 的用户名，避免显示 "unknown"
          username:
            m.username && m.username !== 'unknown'
              ? m.username
              : m.userId === userId
                ? (username || '我')
                : m.username || '匿名用户',
          userRole: m.userRole,
          audioEnabled: m.audioEnabled,
          videoEnabled: m.videoEnabled,
          joinedAt: m.joinedAt,
        }));
        setMembers(mapped);
      } catch (err) {
        console.warn('[WatchPage] Failed to fetch members:', err);
      }
    };

    fetchMembers();
    const interval = setInterval(fetchMembers, MEMBERS_POLL_INTERVAL);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [roomId, userId, setMembers]);

  // 轮询：聊天消息（每 2s）
  useEffect(() => {
    if (!roomId || !userId) return;
    let cancelled = false;

    const fetchMessages = async () => {
      try {
        const msgs = await roomApi.getMessages(roomId, lastMsgTimestampRef.current);
        if (cancelled || msgs.length === 0) return;

        const chatMsgs: ChatMessage[] = msgs.map((m) => ({
          id: m.id,
          userId: m.userId,
          username: m.username,
          content: m.content,
          timestamp: m.timestamp,
        }));
        useChatStore.getState().addMessages(chatMsgs);

        const maxTs = msgs.reduce((acc, m) => (m.timestamp > acc ? m.timestamp : acc), lastMsgTimestampRef.current);
        lastMsgTimestampRef.current = maxTs;
      } catch (err) {
        console.warn('[WatchPage] Failed to fetch messages:', err);
      }
    };

    fetchMessages();
    const interval = setInterval(fetchMessages, MESSAGES_POLL_INTERVAL);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [roomId, userId]);

  // 轮询：视频同步状态（每 3s，仅非房主）
  useEffect(() => {
    if (!roomId || !userId || isOwner) return;
    let cancelled = false;

    const fetchSyncState = async () => {
      try {
        const state = await roomApi.getRoomSyncState(roomId);
        if (cancelled) return;

        const elapsed = state.isPlaying ? Math.max(0, Date.now() - state.lastSyncAt) : 0;
        const expectedTime = (state.playbackTime || 0) + elapsed;

        const videoState = useVideoStore.getState();
        if (videoState.isPlaying !== state.isPlaying) {
          videoState.setPlaying(state.isPlaying);
        }
        // 仅在偏差 > 1.5s 时强制对齐，避免频繁跳转
        if (Math.abs(videoState.playbackTime - expectedTime) > 1500) {
          videoState.setPlaybackTime(expectedTime);
        }
      } catch (err) {
        console.warn('[WatchPage] Failed to fetch sync state:', err);
      }
    };

    fetchSyncState();
    const interval = setInterval(fetchSyncState, SYNC_POLL_INTERVAL);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [roomId, userId, isOwner]);

  // 离开房间
  const handleLeave = useCallback(async () => {
    if (!roomId) return;

    try {
      // 1. 离开 TRTC 房间
      await trtc.leaveRoom();
    } catch {
      // 忽略
    }

    try {
      // 2. 断开 TIM
      await tim.disconnect();
    } catch {
      // 忽略
    }

    try {
      // 3. 调用 leaveRoom API
      await roomApi.leaveRoom(roomId);
    } catch {
      // 即使离开 API 失败也继续清理
    }

    resetRoom();
    resetVideo();
    clearMessages();
    ntpSync.reset();
    navigate('/');
  }, [roomId, trtc, tim, resetRoom, resetVideo, clearMessages, navigate]);

  // 踢人
  const handleKickMember = useCallback(
    async (targetUserId: string) => {
      if (!roomId) return;
      try {
        await roomApi.kickMember(roomId, targetUserId);
        removeMember(targetUserId);
      } catch (err) {
        console.error('踢人失败:', err);
      }
    },
    [roomId, removeMember],
  );

  // 发送聊天消息（通过后端 API，避免 TIM Mock 模式下丢失）
  const handleSendMessage = useCallback(
    async (content: string) => {
      if (!userId || !username || !roomId) return;

      try {
        const sent = await roomApi.sendChatMessage(roomId, content);
        // 乐观追加本地，避免等待轮询延迟；addMessages 会去重
        useChatStore.getState().addMessages([
          {
            id: sent.id,
            userId: sent.userId,
            username: sent.username,
            content: sent.content,
            timestamp: sent.timestamp,
          },
        ]);
        // 推进轮询 since 指针，避免下轮重复拉取本条
        if (sent.timestamp > lastMsgTimestampRef.current) {
          lastMsgTimestampRef.current = sent.timestamp;
        }
      } catch (err) {
        console.error('[WatchPage] Send message failed:', err);
      }
    },
    [userId, username, roomId],
  );

  // 同步信令（通过 TIM 发送）
  const handleSyncSignal = useCallback(
    (action: string, time: number) => {
      if (!roomId) return;

      // 通过 useVideoSync 的 sendSyncSignal 发送（内部会走 TIM sendCustomMessage）
      videoSync.sendSyncSignal(action, time);
    },
    [roomId, videoSync],
  );

  // 设置视频 URL
  const handleSetVideoUrl = useCallback(
    (url: string) => {
      setVideo(url, '');
      // 通过同步信令通知其他成员
      videoSync.sendSyncSignal('set_video', 0);
    },
    [setVideo, videoSync],
  );

  // 构建 remoteUsernames map
  const remoteUsernames = new Map<string, string>();
  members.forEach((m) => {
    if (m.userId !== userId) {
      remoteUsernames.set(m.userId, m.username);
    }
  });

  // 加载状态
  if (loading) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
          position: 'relative',
        }}
      >
        <div className="bg-orbs">
          <div className="orb orb-purple" />
        </div>
        <div className="spinner" style={{ width: 36, height: 36 }} />
        <div style={{ color: 'var(--text-primary)', fontSize: 16, fontWeight: 500 }}>
          正在调试灯光
        </div>
        <div
          className="font-mono"
          style={{ fontSize: 11, color: 'var(--text-faint)', letterSpacing: '0.3em', textTransform: 'uppercase' }}
        >
          {!ntpSync.isCalibrated() ? 'CALIBRATING · NTP' : 'CONNECTING · LIVE'}
        </div>
      </div>
    );
  }

  // 错误状态
  if (error) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
        }}
      >
        <div style={{ fontSize: 36, opacity: 0.4 }}>◍</div>
        <div style={{ color: 'var(--danger)', fontSize: 16 }}>{error}</div>
        <button onClick={() => navigate('/')} className="btn btn-primary btn-sm">
          ← 返回首页
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', position: 'relative' }}>
      {/* 顶部栏 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '12px 22px',
          background: 'rgba(11, 11, 20, 0.7)',
          backdropFilter: 'blur(20px) saturate(140%)',
          WebkitBackdropFilter: 'blur(20px) saturate(140%)',
          borderBottom: '1px solid var(--border-color)',
          flexShrink: 0,
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div
            aria-hidden
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: 'var(--gradient-cinema)',
              display: 'grid',
              placeItems: 'center',
              boxShadow: 'var(--shadow-glow-purple)',
              fontSize: 14,
            }}
          >
            ◍
          </div>
          <h2
            className="font-display"
            style={{ color: 'var(--text-primary)', fontSize: 18, fontWeight: 700, margin: 0, letterSpacing: '-0.01em' }}
          >
            {roomName}
          </h2>
          <span className="divider-dot" />
          <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{members.length}</span> 位观影人
          </span>
          {isOwner && (
            <span className="pill pill-purple">
              ◍ 房主
            </span>
          )}
          {/* TIM/TRTC 连接状态指示 */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className={`pill ${tim.connected ? 'pill-green' : 'pill-muted'}`}>
              {tim.connected ? <span className="dot" /> : null}
              IM {tim.connected ? '在线' : '离线'}
            </span>
            <span className={`pill ${trtc.adapter ? 'pill-green' : 'pill-muted'}`}>
              {trtc.adapter ? <span className="dot" /> : null}
              RTC {trtc.adapter ? '在线' : '离线'}
            </span>
            {ntpSync.isCalibrated() && (
              <span className="pill pill-blue font-mono">
                NTP ±{Math.abs(ntpSync.getOffset())}ms
              </span>
            )}
          </div>
        </div>
        <button onClick={handleLeave} className="btn btn-danger-ghost btn-sm">
          离开房间
        </button>
      </div>

      {/* 主体内容 */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* 左侧主区域：视频播放器 + 控制栏 */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            padding: 20,
            gap: 14,
            overflow: 'hidden',
            minWidth: 0,
          }}
        >
          <VideoPlayer videoUrl={videoUrl} onSyncSignal={handleSyncSignal} />
          <PlaybackControls onSyncSignal={handleSyncSignal} onSetVideoUrl={handleSetVideoUrl} />
        </div>

        {/* 右侧边栏 */}
        <div
          style={{
            width: 340,
            display: 'flex',
            flexDirection: 'column',
            background: 'rgba(15, 15, 28, 0.55)',
            backdropFilter: 'blur(20px) saturate(140%)',
            WebkitBackdropFilter: 'blur(20px) saturate(140%)',
            borderLeft: '1px solid var(--border-color)',
            flexShrink: 0,
          }}
        >
          {/* 侧边栏 Tab */}
          <div className="tabs" style={{ flexShrink: 0 }}>
            {(['rtc', 'members', 'chat'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setSidebarTab(t)}
                className={`tab-btn ${sidebarTab === t ? 'active' : ''}`}
                style={{ padding: '14px 0', fontSize: 13 }}
              >
                {t === 'rtc' ? '视频通话' : t === 'members' ? '成员' : '聊天'}
              </button>
            ))}
          </div>

          {/* 侧边栏内容 */}
          <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            {sidebarTab === 'rtc' && (
              <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ flex: 1, overflow: 'hidden' }}>
                  <RTCVideoGrid
                    localStream={trtc.localStream}
                    localUsername={username || '我'}
                    remoteStreams={trtc.remoteStreams}
                    remoteUsernames={remoteUsernames}
                  />
                </div>
                <div
                  style={{
                    flexShrink: 0,
                    borderTop: '1px solid var(--border-color)',
                    padding: '10px 14px',
                    background: 'rgba(11, 11, 20, 0.4)',
                  }}
                >
                  <RTCControls
                    audioEnabled={trtc.audioEnabled}
                    videoEnabled={trtc.videoEnabled}
                    onToggleAudio={trtc.toggleAudio}
                    onToggleVideo={trtc.toggleVideo}
                  />
                </div>
              </div>
            )}
            {sidebarTab === 'members' && (
              <div style={{ flex: 1, overflowY: 'auto', padding: '14px 14px 20px' }}>
                <MemberList onKickMember={handleKickMember} />
              </div>
            )}
            {sidebarTab === 'chat' && (
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <ChatPanel onSendMessage={handleSendMessage} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WatchPage;
