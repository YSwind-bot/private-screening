import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserStore } from '../stores/useUserStore';
import { roomApi } from '../services/roomApi';
import RoomCard from '../components/RoomCard';

interface Room {
  id: string;
  name: string;
  ownerId: string;
  status: 'waiting' | 'playing' | 'paused' | 'ended';
  maxMembers: number;
  currentMembers: number;
  videoId?: string;
  createdAt: string;
  updatedAt: string;
}

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, username, logout } = useUserStore();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [joinRoomId, setJoinRoomId] = useState('');

  useEffect(() => {
    loadRooms();
  }, []);

  const loadRooms = async () => {
    try {
      setLoading(true);
      const res = await roomApi.listRooms(1, 50);
      setRooms(res.items);
    } catch (err) {
      setError('加载房间列表失败');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = (roomId: string) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    navigate(`/room/${roomId}`);
  };

  const handleJoinById = () => {
    const trimmed = joinRoomId.trim();
    if (!trimmed) return;
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    navigate(`/room/${trimmed}`);
  };

  const liveCount = rooms.filter((r) => r.status === 'playing').length;

  return (
    <div style={{ minHeight: '100vh', position: 'relative' }}>
      <div className="bg-orbs">
        <div className="orb orb-purple" />
        <div className="orb orb-green" />
      </div>

      {/* Sticky glass nav */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          padding: '14px 32px',
          backdropFilter: 'blur(20px) saturate(140%)',
          WebkitBackdropFilter: 'blur(20px) saturate(140%)',
          background: 'rgba(11, 11, 20, 0.65)',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            aria-hidden
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              background: 'var(--gradient-cinema)',
              display: 'grid',
              placeItems: 'center',
              boxShadow: 'var(--shadow-glow-purple)',
              fontSize: 16,
            }}
          >
            ◍
          </div>
          <div>
            <div
              className="font-display"
              style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.01em' }}
            >
              私人放映厅
            </div>
            <div
              className="font-mono"
              style={{ fontSize: 10, color: 'var(--text-faint)', letterSpacing: '0.2em' }}
            >
              PRIVATE · SCREENING · ROOM
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {isAuthenticated ? (
            <>
              <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                你好<span style={{ color: 'var(--text-muted)', margin: '0 6px' }}>·</span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{username}</span>
              </span>
              <button onClick={logout} className="btn btn-ghost btn-sm">
                退出
              </button>
              <button onClick={() => navigate('/create-room')} className="btn btn-primary btn-sm">
                + 创建房间
              </button>
            </>
          ) : (
            <button onClick={() => navigate('/login')} className="btn btn-primary btn-sm">
              登录 / 注册
            </button>
          )}
        </div>
      </header>

      <main style={{ maxWidth: 1100, margin: '0 auto', padding: '56px 32px 80px' }}>
        {/* Hero */}
        <section className="slide-up" style={{ marginBottom: 56 }}>
          <div
            className="font-mono"
            style={{
              fontSize: 11,
              letterSpacing: '0.4em',
              color: 'var(--accent-purple-bright)',
              textTransform: 'uppercase',
              marginBottom: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span style={{ display: 'inline-block', width: 24, height: 1, background: 'currentColor' }} />
            Tonight's Programme
          </div>
          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(40px, 6vw, 68px)',
              fontWeight: 800,
              lineHeight: 1,
              marginBottom: 18,
              letterSpacing: '-0.03em',
            }}
          >
            <span
              style={{
                background: 'linear-gradient(135deg, #f4f4f8 0%, #c4b5ff 50%, #ffadd6 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              一起看，
            </span>
            <br />
            <span style={{ color: 'var(--text-primary)' }}>各自的小宇宙。</span>
          </h1>
          <p
            style={{
              color: 'var(--text-secondary)',
              fontSize: 16,
              maxWidth: 540,
              lineHeight: 1.7,
            }}
          >
            毫秒级同步播放、加密语音通话、即时弹幕——选一部片，
            <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}> 把朋友拉进同一束光里</span>。
          </p>

          {/* Stat strip */}
          <div
            style={{
              marginTop: 28,
              display: 'flex',
              gap: 28,
              flexWrap: 'wrap',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 12,
              color: 'var(--text-muted)',
            }}
          >
            <div>
              <span style={{ color: 'var(--accent-green-bright)', fontSize: 22, fontWeight: 600 }}>
                {String(liveCount).padStart(2, '0')}
              </span>
              <span style={{ marginLeft: 8 }}>正在放映</span>
            </div>
            <div style={{ width: 1, background: 'var(--border-color)' }} />
            <div>
              <span style={{ color: 'var(--accent-blue-bright)', fontSize: 22, fontWeight: 600 }}>
                {String(rooms.length).padStart(2, '0')}
              </span>
              <span style={{ marginLeft: 8 }}>开放房间</span>
            </div>
            <div style={{ width: 1, background: 'var(--border-color)' }} />
            <div>
              <span style={{ color: 'var(--accent-purple-bright)', fontSize: 22, fontWeight: 600 }}>
                ∞
              </span>
              <span style={{ marginLeft: 8 }}>同步精度 / ms</span>
            </div>
          </div>
        </section>

        {/* Join by ID card */}
        <section
          className="glass-card slide-up"
          style={{ padding: 24, marginBottom: 40, animationDelay: '0.05s' }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 16,
            }}
          >
            <div>
              <div
                style={{
                  color: 'var(--text-primary)',
                  fontSize: 16,
                  fontWeight: 600,
                  marginBottom: 4,
                }}
              >
                有邀请码？
              </div>
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                输入房间 ID 即可直接加入私密放映室
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, flex: '1 1 320px', maxWidth: 540 }}>
              <input
                className="input-field font-mono"
                type="text"
                value={joinRoomId}
                onChange={(e) => setJoinRoomId(e.target.value)}
                placeholder="ROOM-XXXX-XXXX"
                onKeyDown={(e) => e.key === 'Enter' && handleJoinById()}
                style={{ letterSpacing: '0.05em' }}
              />
              <button onClick={handleJoinById} className="btn btn-accent">
                加入 ↗
              </button>
            </div>
          </div>
        </section>

        {/* Room grid header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            marginBottom: 22,
          }}
        >
          <h2
            className="font-display"
            style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.01em' }}
          >
            <span style={{ color: 'var(--accent-purple-bright)' }}>—</span> 公共放映厅
          </h2>
          <button onClick={loadRooms} className="btn-link">
            ↻ 刷新
          </button>
        </div>

        {loading && (
          <div
            style={{
              textAlign: 'center',
              padding: 64,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div className="spinner" />
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>正在调度灯光...</div>
          </div>
        )}

        {error && (
          <div
            style={{
              textAlign: 'center',
              color: 'var(--danger)',
              padding: 24,
              border: '1px solid rgba(255, 85, 101, 0.3)',
              borderRadius: 'var(--r-sm)',
              background: 'var(--danger-soft)',
            }}
          >
            {error}
          </div>
        )}

        {!loading && !error && rooms.length === 0 && (
          <div
            className="glass-card"
            style={{
              textAlign: 'center',
              padding: '64px 24px',
              border: '1px dashed var(--border-color)',
            }}
          >
            <div style={{ fontSize: 40, marginBottom: 12, opacity: 0.4 }}>◍</div>
            <div style={{ color: 'var(--text-secondary)', marginBottom: 6, fontSize: 16 }}>
              此刻还没有放映室开门
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 24 }}>
              成为第一个亮起放映灯的人
            </div>
            {isAuthenticated && (
              <button onClick={() => navigate('/create-room')} className="btn btn-primary">
                创建你的第一个放映室
              </button>
            )}
          </div>
        )}

        {!loading && rooms.length > 0 && (
          <div
            className="stagger"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
              gap: 20,
            }}
          >
            {rooms.map((room) => (
              <RoomCard
                key={room.id}
                id={room.id}
                name={room.name}
                currentMembers={room.currentMembers}
                maxMembers={room.maxMembers}
                status={room.status}
                onJoin={handleJoinRoom}
              />
            ))}
          </div>
        )}
      </main>

      <footer
        style={{
          textAlign: 'center',
          padding: '32px 16px',
          color: 'var(--text-faint)',
          fontSize: 11,
          letterSpacing: '0.2em',
          fontFamily: "'JetBrains Mono', monospace",
          borderTop: '1px solid var(--border-color)',
        }}
      >
        © PRIVATE SCREENING · 2026 · ALL ENCRYPTED IN-MEMORY
      </footer>
    </div>
  );
};

export default HomePage;
