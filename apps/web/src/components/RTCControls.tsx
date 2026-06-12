/**
 * RTC 控制组件
 * 摄像头和麦克风开关按钮
 * 接收 useTRTC hook 的返回值作为 props
 */

import React from 'react';

interface RTCControlsProps {
  audioEnabled: boolean;
  videoEnabled: boolean;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
}

const ACTIVE_COLOR = '#00b894';
const INACTIVE_COLOR = '#999';

// 麦克风（开启状态）SVG
const MicOnIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="9" y="2" width="6" height="12" rx="3" ry="3" />
    <path d="M19 11v1a7 7 0 0 1-14 0v-1" />
    <line x1="12" y1="19" x2="12" y2="23" />
    <line x1="8" y1="23" x2="16" y2="23" />
  </svg>
);

// 麦克风（关闭状态，带斜杠）SVG
const MicOffIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="9" y="2" width="6" height="12" rx="3" ry="3" />
    <path d="M19 11v1a7 7 0 0 1-14 0v-1" />
    <line x1="12" y1="19" x2="12" y2="23" />
    <line x1="8" y1="23" x2="16" y2="23" />
    <line x1="3" y1="3" x2="21" y2="21" />
  </svg>
);

// 摄像头（开启状态）SVG
const CameraOnIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polygon points="23 7 16 12 23 17 23 7" />
    <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
  </svg>
);

// 摄像头（关闭状态，带斜杠）SVG
const CameraOffIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polygon points="23 7 16 12 23 17 23 7" />
    <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
    <line x1="3" y1="3" x2="21" y2="21" />
  </svg>
);

const RTCControls: React.FC<RTCControlsProps> = ({
  audioEnabled,
  videoEnabled,
  onToggleAudio,
  onToggleVideo,
}) => {
  const [hoveredKey, setHoveredKey] = React.useState<'audio' | 'video' | null>(null);

  const itemStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
  };

  const getButtonStyle = (isHovered: boolean): React.CSSProperties => ({
    width: 48,
    height: 48,
    borderRadius: '50%',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: isHovered ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.08)',
    transition: 'background 0.2s ease',
    padding: 0,
  });

  const labelStyle = (color: string): React.CSSProperties => ({
    fontSize: 12,
    color,
    lineHeight: 1,
    userSelect: 'none',
  });

  const audioColor = audioEnabled ? ACTIVE_COLOR : INACTIVE_COLOR;
  const videoColor = videoEnabled ? ACTIVE_COLOR : INACTIVE_COLOR;
  const audioLabel = audioEnabled ? '关闭麦克风' : '开启麦克风';
  const videoLabel = videoEnabled ? '关闭摄像头' : '开启摄像头';

  return (
    <div
      style={{
        display: 'flex',
        gap: 20,
        alignItems: 'center',
        justifyContent: 'center',
        padding: '8px 0',
      }}
    >
      {/* 麦克风 */}
      <div style={itemStyle}>
        <button
          onClick={onToggleAudio}
          onMouseEnter={() => setHoveredKey('audio')}
          onMouseLeave={() => setHoveredKey(null)}
          style={getButtonStyle(hoveredKey === 'audio')}
          title={audioLabel}
          aria-label={audioLabel}
        >
          {audioEnabled ? (
            <MicOnIcon color={audioColor} />
          ) : (
            <MicOffIcon color={audioColor} />
          )}
        </button>
        <span style={labelStyle(audioColor)}>{audioLabel}</span>
      </div>

      {/* 摄像头 */}
      <div style={itemStyle}>
        <button
          onClick={onToggleVideo}
          onMouseEnter={() => setHoveredKey('video')}
          onMouseLeave={() => setHoveredKey(null)}
          style={getButtonStyle(hoveredKey === 'video')}
          title={videoLabel}
          aria-label={videoLabel}
        >
          {videoEnabled ? (
            <CameraOnIcon color={videoColor} />
          ) : (
            <CameraOffIcon color={videoColor} />
          )}
        </button>
        <span style={labelStyle(videoColor)}>{videoLabel}</span>
      </div>
    </div>
  );
};

export default RTCControls;
