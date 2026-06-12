import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserStore } from '../stores/useUserStore';
import { authApi } from '../services/authApi';

type TabType = 'login' | 'register';

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useUserStore();
  const [tab, setTab] = useState<TabType>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password.trim()) {
      setError('请填写用户名和密码');
      return;
    }

    try {
      setLoading(true);
      let res;
      if (tab === 'login') {
        res = await authApi.login(username.trim(), password);
      } else {
        res = await authApi.register(username.trim(), password);
      }
      login(res.user.id, res.user.username, res.token);
      navigate('/');
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        (tab === 'login' ? '登录失败，请检查用户名和密码' : '注册失败，用户名可能已被占用');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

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
        <div className="orb orb-pink" />
        <div className="orb orb-blue" />
      </div>

      {/* Brand mark above card */}
      <div style={{ width: '100%', maxWidth: 440 }}>
        <div className="slide-up" style={{ textAlign: 'center', marginBottom: 28 }}>
          <div
            className="font-mono"
            style={{
              fontSize: 11,
              letterSpacing: '0.4em',
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
              marginBottom: 12,
            }}
          >
            ◍ Private Screening · est.2026
          </div>
          <h1
            className="font-display"
            style={{
              fontSize: 44,
              fontWeight: 700,
              background: 'linear-gradient(135deg, #f4f4f8 0%, #c4b5ff 60%, #ffadd6 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              marginBottom: 6,
            }}
          >
            私人放映厅
          </h1>
          <div style={{ color: 'var(--text-secondary)', fontSize: 14, fontStyle: 'italic' }}>
            一束光，几个人。 <span style={{ color: 'var(--text-faint)' }}>—— 共度一场私享时光</span>
          </div>
        </div>

        <div
          className="glass-card slide-up"
          style={{
            width: '100%',
            padding: '36px 36px 28px',
            animationDelay: '0.1s',
            boxShadow: 'var(--shadow-lg), 0 0 80px rgba(124, 92, 231, 0.12)',
          }}
        >
          {/* Tabs */}
          <div className="tabs" style={{ marginBottom: 28 }}>
            <button
              type="button"
              onClick={() => { setTab('login'); setError(''); }}
              className={`tab-btn ${tab === 'login' ? 'active' : ''}`}
            >
              登录
            </button>
            <button
              type="button"
              onClick={() => { setTab('register'); setError(''); }}
              className={`tab-btn ${tab === 'register' ? 'active' : ''}`}
            >
              注册
            </button>
          </div>

          <form onSubmit={handleSubmit} className="stagger">
            <div className="slide-up" style={{ marginBottom: 18 }}>
              <label className="label" htmlFor="login-username">用户名</label>
              <input
                id="login-username"
                className="input-field"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="例如  midnight_owl"
                autoComplete="username"
              />
            </div>

            <div className="slide-up" style={{ marginBottom: 22 }}>
              <label className="label" htmlFor="login-password">密码</label>
              <input
                id="login-password"
                className="input-field"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 位"
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              />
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
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span>⚠</span> {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary slide-up"
              style={{ width: '100%', padding: '14px 0', fontSize: 15 }}
            >
              {loading ? (
                <>
                  <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />
                  处理中
                </>
              ) : (
                <>
                  {tab === 'login' ? '进入放映厅' : '加入我们'}
                  <span style={{ fontSize: 16 }}>→</span>
                </>
              )}
            </button>
          </form>

          <hr className="hairline" style={{ margin: '24px 0 16px' }} />

          <div style={{ textAlign: 'center' }}>
            <button onClick={() => navigate('/')} className="btn-link">
              ← 返回首页
            </button>
          </div>
        </div>

        <div
          className="font-mono fade-in"
          style={{
            textAlign: 'center',
            marginTop: 24,
            fontSize: 10,
            color: 'var(--text-faint)',
            letterSpacing: '0.2em',
            animationDelay: '0.4s',
          }}
        >
          PRIVATE · ENCRYPTED · IN-SYNC
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
