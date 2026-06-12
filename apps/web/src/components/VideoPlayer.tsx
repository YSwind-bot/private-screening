import React, { useRef, useEffect, useCallback, useMemo } from 'react';
import { useVideoStore } from '../stores/useVideoStore';
import { useRoomStore } from '../stores/useRoomStore';
import {
  detectVideoSourceType,
  extractBilibiliBV,
  buildBilibiliEmbedUrl,
} from '../utils/videoSource';

interface VideoPlayerProps {
  videoUrl: string | null;
  onSyncSignal?: (action: string, time: number) => void;
}

/** 视频区域共用尺寸样式 */
const VIDEO_FRAME_STYLE: React.CSSProperties = {
  width: '100%',
  aspectRatio: '16/9',
  borderRadius: 14,
  background: '#000',
  display: 'block',
  border: 0,
  boxShadow: '0 24px 60px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.05)',
};

/** 警告提示色（黄色/橙色） */
const WARN_COLOR = '#fdcb6e';

const VideoPlayer: React.FC<VideoPlayerProps> = ({ videoUrl, onSyncSignal }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { isPlaying, playbackTime, duration, setPlaying, setPlaybackTime, setDuration } = useVideoStore();
  const { isOwner } = useRoomStore();

  const sourceType = useMemo(() => (videoUrl ? detectVideoSourceType(videoUrl) : 'unknown'), [videoUrl]);
  const isPlayable = sourceType === 'direct' || sourceType === 'local';

  // 同步播放/暂停状态（仅可控播放源）
  useEffect(() => {
    if (!isPlayable) return;
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying && video.paused) {
      video.play().catch(() => { /* 自动播放被阻止 */ });
    } else if (!isPlaying && !video.paused) {
      video.pause();
    }
  }, [isPlaying, isPlayable]);

  // 同步播放时间（仅成员模式，由同步信令驱动）
  useEffect(() => {
    if (!isPlayable) return;
    const video = videoRef.current;
    if (!video || isOwner) return;
    const diff = Math.abs(video.currentTime * 1000 - playbackTime);
    if (diff > 500) {
      video.currentTime = playbackTime / 1000;
    }
  }, [playbackTime, isOwner, isPlayable]);

  // 获取视频时长
  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current;
    if (video) {
      setDuration(video.duration);
    }
  }, [setDuration]);

  // 更新当前播放时间
  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current;
    if (video) {
      setPlaybackTime(video.currentTime * 1000);
    }
  }, [setPlaybackTime]);

  // 房主操作：播放/暂停
  const handlePlayPause = () => {
    if (!isOwner) return;
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play().catch(() => {});
      setPlaying(true);
      onSyncSignal?.('play', video.currentTime * 1000);
    } else {
      video.pause();
      setPlaying(false);
      onSyncSignal?.('pause', video.currentTime * 1000);
    }
  };

  // 房主操作：跳转
  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isOwner) return;
    const video = videoRef.current;
    if (!video || !duration) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const seekTime = ratio * video.duration;
    video.currentTime = seekTime;
    setPlaybackTime(seekTime * 1000);
    onSyncSignal?.('seek', seekTime * 1000);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // 提示横幅样式
  const noticeBannerStyle: React.CSSProperties = {
    marginTop: 10,
    padding: '10px 14px',
    background: 'rgba(253, 203, 110, 0.08)',
    border: '1px solid rgba(253, 203, 110, 0.3)',
    borderRadius: 10,
    color: WARN_COLOR,
    fontSize: 12,
    lineHeight: 1.5,
    backdropFilter: 'blur(10px)',
  };

  // 占位（无视频）
  if (!videoUrl) {
    return (
      <div
        style={{
          ...VIDEO_FRAME_STYLE,
          background:
            'radial-gradient(ellipse at center, rgba(124, 92, 231, 0.10), transparent 60%), linear-gradient(135deg, #14142a 0%, #0d0d1a 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
          fontSize: 15,
          gap: 14,
          border: '1px solid var(--border-color)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          aria-hidden
          style={{
            position: 'absolute',
            inset: '-50%',
            background:
              'conic-gradient(from 0deg, transparent, rgba(124, 92, 231, 0.08), transparent 30%)',
            animation: 'spin 14s linear infinite',
          }}
        />
        <div style={{ position: 'relative', fontSize: 56, opacity: 0.35, lineHeight: 1 }}>◍</div>
        <div
          className="font-mono"
          style={{
            position: 'relative',
            fontSize: 11,
            letterSpacing: '0.4em',
            color: 'var(--text-faint)',
            textTransform: 'uppercase',
          }}
        >
          NO SIGNAL
        </div>
        <div style={{ position: 'relative', color: 'var(--text-muted)', fontSize: 13 }}>
          等待房主设置视频源...
        </div>
      </div>
    );
  }

  // 网盘链接 — 无法播放
  if (sourceType === 'cloud-drive') {
    return (
      <div style={{ width: '100%' }}>
        <div
          style={{
            ...VIDEO_FRAME_STYLE,
            background: 'linear-gradient(135deg, #14142a 0%, #0d0d1a 100%)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            color: 'var(--text-primary)',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 40 }}>🗄️</div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>检测到网盘链接</div>
          <div
            className="font-mono"
            style={{
              fontSize: 12,
              color: 'var(--text-muted)',
              maxWidth: 480,
              wordBreak: 'break-all',
            }}
          >
            {videoUrl}
          </div>
        </div>
        <div style={noticeBannerStyle}>
          ⚠️ 网盘链接无法直接播放，请下载后使用本地文件方式播放。
        </div>
      </div>
    );
  }

  // Bilibili 嵌入
  if (sourceType === 'bilibili') {
    const bvid = extractBilibiliBV(videoUrl);
    if (!bvid) {
      return (
        <div style={{ width: '100%' }}>
          <div
            style={{
              ...VIDEO_FRAME_STYLE,
              background: 'linear-gradient(135deg, #14142a 0%, #0d0d1a 100%)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              fontSize: 14,
              padding: 24,
              textAlign: 'center',
            }}
          >
            无法从该 Bilibili 链接中解析 BV 号，请使用形如 https://www.bilibili.com/video/BVxxxxxx 的完整链接。
          </div>
          <div style={noticeBannerStyle}>
            ⚠️ Bilibili 短链接（b23.tv）需先在浏览器中打开获取完整链接。
          </div>
        </div>
      );
    }
    return (
      <div style={{ width: '100%' }}>
        <iframe
          src={buildBilibiliEmbedUrl(bvid)}
          style={VIDEO_FRAME_STYLE}
          allowFullScreen
          scrolling="no"
          frameBorder={0}
          // bilibili 要求允许 autoplay/encrypted-media；我们设置 autoplay=0 但仍声明权限以兼容
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        />
        <div style={noticeBannerStyle}>
          ⚠️ Bilibili 视频使用内置播放器，同步控制不可用。
        </div>
      </div>
    );
  }

  // direct / local — HTML5 video
  const progress = duration > 0 ? (playbackTime / 1000 / duration) * 100 : 0;

  return (
    <div style={{ width: '100%' }}>
      <video
        ref={videoRef}
        src={videoUrl}
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onPlay={() => !isOwner || setPlaying(true)}
        onPause={() => !isOwner || setPlaying(false)}
        style={VIDEO_FRAME_STYLE}
      />

      {/* 播放控制栏 */}
      <div style={{ padding: '14px 4px 4px', display: 'flex', alignItems: 'center', gap: 14 }}>
        {/* 播放/暂停 */}
        <button
          onClick={handlePlayPause}
          disabled={!isOwner}
          aria-label={isPlaying ? 'pause' : 'play'}
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            background: isOwner
              ? 'linear-gradient(135deg, #7c5ce7, #5e3fc4)'
              : 'rgba(255, 255, 255, 0.04)',
            border: '1px solid ' + (isOwner ? 'rgba(155, 125, 255, 0.4)' : 'var(--border-color)'),
            color: isOwner ? '#fff' : 'var(--text-faint)',
            cursor: isOwner ? 'pointer' : 'not-allowed',
            fontSize: 13,
            display: 'grid',
            placeItems: 'center',
            boxShadow: isOwner ? '0 6px 18px rgba(124, 92, 231, 0.35)' : 'none',
            transition: 'transform 0.2s var(--ease-spring), box-shadow 0.25s',
          }}
        >
          {isPlaying ? '❚❚' : '▶'}
        </button>

        {/* 进度条 */}
        <div
          onClick={handleSeek}
          style={{
            flex: 1,
            height: 6,
            background: 'rgba(255, 255, 255, 0.06)',
            borderRadius: 999,
            cursor: isOwner ? 'pointer' : 'default',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: '100%',
              background: 'linear-gradient(90deg, #7c5ce7, #e84393)',
              borderRadius: 999,
              transition: 'width 0.1s linear',
              boxShadow: '0 0 12px rgba(124, 92, 231, 0.5)',
            }}
          />
        </div>

        {/* 时间显示 */}
        <span
          className="font-mono"
          style={{
            color: 'var(--text-secondary)',
            fontSize: 12,
            whiteSpace: 'nowrap',
            letterSpacing: '0.05em',
          }}
        >
          {formatTime(playbackTime / 1000)}
          <span style={{ color: 'var(--text-faint)' }}> / {formatTime(duration)}</span>
        </span>
      </div>

      {sourceType === 'local' && (
        <div style={noticeBannerStyle}>
          ⚠️ 本地文件仅在当前设备可见，其他成员无法观看。
        </div>
      )}
    </div>
  );
};

export default VideoPlayer;
