import React, { useRef } from 'react';

interface RoomCardProps {
  id: string;
  name: string;
  currentMembers: number;
  maxMembers: number;
  status: 'waiting' | 'playing' | 'paused' | 'ended';
  onJoin: (roomId: string) => void;
}

const statusMeta: Record<
  string,
  { label: string; pillClass: string; icon: string }
> = {
  waiting: { label: '等待中', pillClass: 'pill-yellow', icon: '◔' },
  playing: { label: 'LIVE', pillClass: 'pill-green', icon: '●' },
  paused: { label: '已暂停', pillClass: 'pill-blue', icon: '❘❘' },
  ended: { label: '已结束', pillClass: 'pill-muted', icon: '○' },
};

const RoomCard: React.FC<RoomCardProps> = ({
  id,
  name,
  currentMembers,
  maxMembers,
  status,
  onJoin,
}) => {
  const isJoinable = status !== 'ended' && currentMembers < maxMembers;
  const cardRef = useRef<HTMLDivElement>(null);
  const meta = statusMeta[status] ?? statusMeta.waiting!;

  // Spotlight follow on hover
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    card.style.setProperty('--mx', `${x}%`);
    card.style.setProperty('--my', `${y}%`);
  };

  const fillPct = Math.min(100, (currentMembers / maxMembers) * 100);

  return (
    <div
      ref={cardRef}
      className="slide-up-stagger"
      onMouseMove={handleMouseMove}
      onClick={() => isJoinable && onJoin(id)}
      style={{
        position: 'relative',
        background: 'rgba(22, 22, 38, 0.7)',
        backdropFilter: 'blur(16px) saturate(140%)',
        WebkitBackdropFilter: 'blur(16px) saturate(140%)',
        borderRadius: 'var(--r-md)',
        padding: 22,
        cursor: isJoinable ? 'pointer' : 'default',
        opacity: isJoinable ? 1 : 0.55,
        border: '1px solid var(--border-color)',
        overflow: 'hidden',
        transition: 'transform 0.4s var(--ease-out), border-color 0.3s var(--ease-out), box-shadow 0.3s var(--ease-out)',
        transform: 'translateY(0)',
        animationFillMode: 'both',
      }}
      onMouseEnter={(e) => {
        if (isJoinable) {
          e.currentTarget.style.transform = 'translateY(-4px)';
          e.currentTarget.style.borderColor = 'rgba(124, 92, 231, 0.4)';
          e.currentTarget.style.boxShadow = '0 20px 50px rgba(0, 0, 0, 0.5), 0 0 40px rgba(124, 92, 231, 0.15)';
        }
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.borderColor = 'var(--border-color)';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      {/* Spotlight overlay */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle 200px at var(--mx, 50%) var(--my, 0%), rgba(124, 92, 231, 0.15), transparent 70%)',
          pointerEvents: 'none',
          opacity: isJoinable ? 1 : 0,
          transition: 'opacity 0.3s',
        }}
      />

      {/* Top stripe accent */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 1,
          background:
            status === 'playing'
              ? 'linear-gradient(90deg, transparent, rgba(0, 184, 148, 0.6), transparent)'
              : 'linear-gradient(90deg, transparent, rgba(124, 92, 231, 0.4), transparent)',
        }}
      />

      <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            className="font-mono"
            style={{
              fontSize: 10,
              color: 'var(--text-faint)',
              letterSpacing: '0.15em',
              marginBottom: 6,
            }}
          >
            ROOM · {id.slice(0, 8).toUpperCase()}
          </div>
          <h3
            className="font-display"
            style={{
              color: 'var(--text-primary)',
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: '-0.01em',
              lineHeight: 1.2,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {name}
          </h3>
        </div>
        <span className={`pill ${meta.pillClass}`}>
          {status === 'playing' ? <span className="dot" /> : null}
          {meta.label}
        </span>
      </div>

      {/* Member capacity bar */}
      <div style={{ position: 'relative', marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            marginBottom: 8,
            fontSize: 12,
          }}
        >
          <span style={{ color: 'var(--text-secondary)' }}>容纳</span>
          <span className="font-mono" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
            {currentMembers}<span style={{ color: 'var(--text-muted)' }}> / {maxMembers}</span>
          </span>
        </div>
        <div
          style={{
            height: 4,
            background: 'rgba(255, 255, 255, 0.05)',
            borderRadius: 999,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${fillPct}%`,
              height: '100%',
              background:
                fillPct >= 100
                  ? 'linear-gradient(90deg, #ff5565, #e84393)'
                  : 'var(--gradient-cinema)',
              borderRadius: 999,
              transition: 'width 0.4s var(--ease-out)',
              boxShadow: '0 0 8px currentColor',
            }}
          />
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          color: 'var(--text-muted)',
          fontSize: 12,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ opacity: 0.7 }}>◍</span> 私密放映
        </span>
        {isJoinable ? (
          <span
            style={{
              color: 'var(--accent-purple-bright)',
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            进入 →
          </span>
        ) : (
          <span style={{ color: 'var(--text-faint)' }}>已满 / 已结束</span>
        )}
      </div>
    </div>
  );
};

export default RoomCard;
