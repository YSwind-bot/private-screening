/**
 * RTC 视频网格组件
 * 显示本地视频流（小窗）和远程用户视频流
 * 网格布局（2x5 或自适应）
 * 每个视频窗口显示用户名标签
 */

import React, { useEffect, useRef } from 'react';

interface RemoteStreamInfo {
  userId: string;
  username?: string;
  stream: MediaStream;
}

interface RTCVideoGridProps {
  localStream: MediaStream | null;
  localUsername?: string;
  remoteStreams: Map<string, MediaStream>;
  remoteUsernames?: Map<string, string>;
}

const RTCVideoGrid: React.FC<RTCVideoGridProps> = ({
  localStream,
  localUsername = '我',
  remoteStreams,
  remoteUsernames,
}) => {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());

  // 绑定本地视频流
  useEffect(() => {
    const video = localVideoRef.current;
    if (video && localStream) {
      video.srcObject = localStream;
      video.play().catch(() => {
        // 自动播放可能被阻止
      });
    }
    return () => {
      if (video) {
        video.srcObject = null;
      }
    };
  }, [localStream]);

  // 绑定远程视频流
  useEffect(() => {
    remoteStreams.forEach((stream, userId) => {
      const video = remoteVideoRefs.current.get(userId);
      if (video && video.srcObject !== stream) {
        video.srcObject = stream;
        video.play().catch(() => {
          // 自动播放可能被阻止
        });
      }
    });

    // 清理已断开的远程流
    remoteVideoRefs.current.forEach((video, userId) => {
      if (!remoteStreams.has(userId)) {
        video.srcObject = null;
        remoteVideoRefs.current.delete(userId);
      }
    });
  }, [remoteStreams]);

  const totalStreams = (localStream ? 1 : 0) + remoteStreams.size;
  // 根据流数量决定网格列数
  const columns = totalStreams <= 1 ? 1 : totalStreams <= 2 ? 2 : totalStreams <= 4 ? 2 : 3;

  // 构建远程流信息列表
  const remoteStreamList: RemoteStreamInfo[] = [];
  remoteStreams.forEach((stream, userId) => {
    remoteStreamList.push({
      userId,
      username: remoteUsernames?.get(userId) && remoteUsernames.get(userId) !== 'unknown'
        ? remoteUsernames.get(userId)!
        : `用户${userId.slice(0, 6)}`,
      stream,
    });
  });

  if (totalStreams === 0) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#666',
          fontSize: 13,
          padding: 20,
          height: '100%',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>👥</div>
          <div>暂无视频通话</div>
          <div style={{ fontSize: 11, marginTop: 4, color: '#555' }}>开启摄像头或麦克风加入通话</div>
        </div>
      </div>
    );
  }

  const videoContainerStyle: React.CSSProperties = {
    position: 'relative',
    borderRadius: 8,
    overflow: 'hidden',
    background: '#1a1a2e',
    aspectRatio: '16/9',
  };

  const videoStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    display: 'block',
  };

  const nameLabelStyle: React.CSSProperties = {
    position: 'absolute',
    bottom: 4,
    left: 4,
    background: 'rgba(0, 0, 0, 0.7)',
    color: '#e0e0e0',
    fontSize: 11,
    padding: '2px 8px',
    borderRadius: 4,
    maxWidth: '80%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${columns}, 1fr)`,
        gap: 8,
        padding: 8,
        overflowY: 'auto',
        maxHeight: '100%',
      }}
    >
      {/* 本地视频流 */}
      {localStream && (
        <div style={videoContainerStyle}>
          <video
            ref={localVideoRef}
            muted
            playsInline
            autoPlay
            style={videoStyle}
          />
          <span style={nameLabelStyle}>{localUsername}</span>
        </div>
      )}

      {/* 远程视频流 */}
      {remoteStreamList.map((info) => (
        <div key={info.userId} style={videoContainerStyle}>
          <video
            ref={(el) => {
              if (el) {
                remoteVideoRefs.current.set(info.userId, el);
              }
            }}
            playsInline
            autoPlay
            style={videoStyle}
          />
          <span style={nameLabelStyle}>{info.username}</span>
        </div>
      ))}
    </div>
  );
};

export default RTCVideoGrid;
