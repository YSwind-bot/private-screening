import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserStore } from '../stores/useUserStore';
import { roomApi } from '../services/roomApi';

const CreateRoomPage: React.FC = () => {
  const navigate = useNavigate();
  const { userId } = useUserStore();
  const [roomName, setRoomName] = useState('');
  const [maxMembers, setMaxMembers] = useState(6);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!roomName.trim()) {
      setError('请输入房间名称');
      return;
    }

    try {
      setLoading(true);
      const room = await roomApi.createRoom(roomName.trim(), maxMembers);
      navigate(`/room/${room.id}`);
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || '创建房间失败';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // 未登录重定向
  if (!userId) {
    navigate('/login');
    return null;
  }

  const sliderPercent = ((maxMembers - 2) / (10 - 2)) * 100;

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px 20px',
        position: 'relative',
      }}
    >
      <div className="bg-orbs">
        <div className="orb orb-purple" />
        <div className="orb orb-green" />
      </div>

      <div style={{ width: '100%', maxWidth: 480 }}>
        <div className="slide-up" style={{ textAlign: 'center', marginBottom: 24 }}>
          <div
            className="font-mono"
            style={{
              fontSize: 11,
              letterSpacing: '0.4em',
              color: 'var(--accent-purple-bright)',
              textTransform: 'uppercase',
              marginBottom: 10,
            }}
          >
            ◍ NEW SCREENING ROOM
          </div>
          <h1
            className="font-display"
            style={{
              fontSize: 38,
              fontWeight: 700,
              letterSpacing: '-0.02em',
            }}
          >
            <span
              style={{
                background: 'linear-gradient(135deg, #f4f4f8 0%, #c4b5ff 80%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              开一间放映室
            </span>
          </h1>
          <div style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 6 }}>
            选个名字，邀请朋友，让灯暗下来
          </div>
        </div>

        <div
          className="glass-card slide-up"
          style={{
            width: '100%',
            padding: '32px 32px 24px',
            animationDelay: '0.1s',
            boxShadow: 'var(--shadow-lg), 0 0 80px rgba(124, 92, 231, 0.12)',
          }}
        >
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 24 }}>
              <label className="label" htmlFor="room-name">放映室名称</label>
              <input
                id="room-name"
                className="input-field"
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="例如  周五电影夜 · 灯下私语"
                maxLength={30}
              />
              <div
                className="font-mono"
                style={{
                  textAlign: 'right',
                  marginTop: 6,
                  fontSize: 11,
                  color: 'var(--text-faint)',
                }}
              >
                {roomName.length} / 30
              </div>
            </div>

            <div style={{ marginBottom: 28 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  marginBottom: 12,
                }}
              >
                <span className="label" style={{ marginBottom: 0 }}>容纳人数</span>
                <span
                  className="font-mono"
                  style={{
                    fontSize: 28,
                    fontWeight: 700,
                    background: 'var(--gradient-cinema)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                    lineHeight: 1,
                  }}
                >
                  {maxMembers}
                  <span style={{ fontSize: 13, color: 'var(--text-muted)', marginLeft: 4 }}>位</span>
                </span>
              </div>
              <div style={{ position: 'relative' }}>
                <div
                  aria-hidden
                  style={{
                    position: 'absolute',
                    inset: 0,
                    height: 4,
                    top: 6,
                    background: `linear-gradient(90deg, var(--accent-purple) 0%, var(--accent-pink) ${sliderPercent}%, rgba(255,255,255,0.06) ${sliderPercent}%, rgba(255,255,255,0.06) 100%)`,
                    borderRadius: 999,
                    pointerEvents: 'none',
                  }}
                />
                <input
                  type="range"
                  min={2}
                  max={10}
                  value={maxMembers}
                  onChange={(e) => setMaxMembers(parseInt(e.target.value))}
                  style={{ position: 'relative', background: 'transparent' }}
                />
              </div>
              <div
                className="font-mono"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: 'var(--text-faint)',
                  fontSize: 11,
                  marginTop: 10,
                  letterSpacing: '0.1em',
                }}
              >
                <span>02 · 私密</span>
                <span>10 · 沙龙</span>
              </div>
            </div>

            {error && (
              <div
                className="fade-in"
                style={{
                  background: 'var(--danger-soft)',
                  border: '1px solid rgba(255, 85, 101, 0.3)',
                  color: 'var(--danger)',
                  borderRadius: 'var(--r-sm)',
                  padding: '10px 14px',
                  fontSize: 13,
                  marginBottom: 16,
                }}
              >
                ⚠ {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
              style={{ width: '100%', padding: '14px 0', fontSize: 15 }}
            >
              {loading ? (
                <>
                  <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />
                  灯光调试中
                </>
              ) : (
                <>开始放映 ◍</>
              )}
            </button>
          </form>

          <hr className="hairline" style={{ margin: '20px 0 12px' }} />
          <div style={{ textAlign: 'center' }}>
            <button onClick={() => navigate('/')} className="btn-link">
              ← 返回首页
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateRoomPage;
