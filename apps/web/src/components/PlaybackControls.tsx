import React, { useRef, useState } from 'react';
import { useVideoStore } from '../stores/useVideoStore';
import { useRoomStore } from '../stores/useRoomStore';

interface PlaybackControlsProps {
  onSyncSignal?: (action: string, time: number) => void;
  onSetVideoUrl?: (url: string) => void;
}

const PlaybackControls: React.FC<PlaybackControlsProps> = ({ onSyncSignal, onSetVideoUrl }) => {
  const { isPlaying, playbackTime, duration, setPlaying, setPlaybackTime } = useVideoStore();
  const { isOwner } = useRoomStore();
  const [urlInput, setUrlInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handlePlayPause = () => {
    if (!isOwner) return;
    const newPlaying = !isPlaying;
    setPlaying(newPlaying);
    onSyncSignal?.(newPlaying ? 'play' : 'pause', playbackTime);
  };

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isOwner) return;
    const newTime = parseFloat(e.target.value);
    setPlaybackTime(newTime);
    onSyncSignal?.('seek', newTime);
  };

  const handleSetUrl = () => {
    if (!isOwner || !urlInput.trim()) return;
    onSetVideoUrl?.(urlInput.trim());
    setUrlInput('');
  };

  const handlePickLocalFile = () => {
    if (!isOwner) return;
    fileInputRef.current?.click();
  };

  const handleLocalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // 重置 input value，便于再次选择同一文件
    e.target.value = '';
    if (!file || !isOwner) return;
    const blobUrl = URL.createObjectURL(file);
    onSetVideoUrl?.(blobUrl);
  };

  return (
    <div
      style={{
        background: 'rgba(15, 15, 28, 0.6)',
        backdropFilter: 'blur(18px) saturate(140%)',
        WebkitBackdropFilter: 'blur(18px) saturate(140%)',
        borderRadius: 14,
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        border: '1px solid var(--border-color)',
        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
      }}
    >
      {/* 播放/暂停 + 进度条 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button
          onClick={handlePlayPause}
          disabled={!isOwner}
          className={isOwner ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm'}
          style={{ minWidth: 78 }}
        >
          {isPlaying ? '❚❚ 暂停' : '▶ 播放'}
        </button>

        {/* 进度条 */}
        <input
          type="range"
          min={0}
          max={duration > 0 ? duration * 1000 : 0}
          value={playbackTime}
          onChange={handleProgressChange}
          disabled={!isOwner}
          style={{
            flex: 1,
            cursor: isOwner ? 'pointer' : 'not-allowed',
          }}
        />

        {/* 时间显示 */}
        <span
          className="font-mono"
          style={{
            color: 'var(--text-secondary)',
            fontSize: 12,
            whiteSpace: 'nowrap',
            minWidth: 110,
            textAlign: 'right',
            letterSpacing: '0.05em',
          }}
        >
          {formatTime(playbackTime)}
          <span style={{ color: 'var(--text-faint)' }}> / {formatTime(duration * 1000)}</span>
        </span>
      </div>

      {/* 视频 URL 输入（仅房主） */}
      {isOwner && (
        <>
          <div
            className="font-mono"
            style={{
              fontSize: 10,
              letterSpacing: '0.2em',
              color: 'var(--text-faint)',
              textTransform: 'uppercase',
              marginTop: 2,
            }}
          >
            · 视频源
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="粘贴视频 URL · 支持直链 / Bilibili"
              onKeyDown={(e) => e.key === 'Enter' && handleSetUrl()}
              className="input-field"
              style={{ flex: '1 1 240px', padding: '9px 14px', fontSize: 13 }}
            />
            <button onClick={handleSetUrl} className="btn btn-accent btn-sm">
              设置 ↗
            </button>
            <button onClick={handlePickLocalFile} className="btn btn-ghost btn-sm">
              📁 本地文件
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handleLocalFileChange}
              style={{ display: 'none' }}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default PlaybackControls;
