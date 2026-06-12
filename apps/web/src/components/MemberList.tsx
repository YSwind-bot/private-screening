import React from 'react';
import { useRoomStore } from '../stores/useRoomStore';

interface MemberListProps {
  onKickMember?: (userId: string) => void;
}

const AVATAR_PALETTE: Array<[string, string]> = [
  ['#7c5ce7', '#5e3fc4'],
  ['#00b894', '#00d9a8'],
  ['#e17055', '#ff8862'],
  ['#0984e3', '#74b9ff'],
  ['#ff5565', '#d63031'],
  ['#fdcb6e', '#f0a830'],
  ['#e84393', '#ff7eb6'],
  ['#00cec9', '#74e3df'],
];

const MemberList: React.FC<MemberListProps> = ({ onKickMember }) => {
  const { members, isOwner } = useRoomStore();

  const getInitial = (name: string) => name.charAt(0).toUpperCase();

  const getAvatarGradient = (name: string) => {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const pair = AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length] ?? AVATAR_PALETTE[0]!;
    return `linear-gradient(135deg, ${pair[0]}, ${pair[1]})`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div
        className="font-mono"
        style={{
          fontSize: 10,
          letterSpacing: '0.2em',
          color: 'var(--text-faint)',
          textTransform: 'uppercase',
          padding: '4px 4px 12px',
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <span>· 在线成员</span>
        <span>{String(members.length).padStart(2, '0')}</span>
      </div>

      {members.length === 0 && (
        <div
          style={{
            color: 'var(--text-muted)',
            textAlign: 'center',
            padding: 24,
            fontSize: 13,
            border: '1px dashed var(--border-color)',
            borderRadius: 'var(--r-sm)',
          }}
        >
          暂无成员
        </div>
      )}

      {members.map((member) => {
        const isMemberOwner = member.userRole === 'owner';
        // 避免显示 "unknown"，用 userId 前 6 位兑底
        const displayName =
          member.username && member.username !== 'unknown'
            ? member.username
            : `用户${member.userId.slice(0, 6)}`;
        return (
          <div
            key={member.id}
            className="fade-in"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 12px',
              borderRadius: 'var(--r-sm)',
              background: 'rgba(255, 255, 255, 0.03)',
              border: `1px solid ${isMemberOwner ? 'rgba(124, 92, 231, 0.25)' : 'var(--border-color)'}`,
              transition: 'background 0.2s var(--ease-out)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
              {/* Avatar with gradient ring */}
              <div
                style={{
                  position: 'relative',
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                    background: getAvatarGradient(displayName),
                    display: 'grid',
                    placeItems: 'center',
                    color: '#fff',
                    fontSize: 15,
                    fontWeight: 700,
                    fontFamily: "'Bricolage Grotesque', sans-serif",
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
                  }}
                >
                  {getInitial(displayName)}
                </div>
                {/* Online dot */}
                <span
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: 'var(--accent-green-bright)',
                    border: '2px solid #11111d',
                    animation: 'pulseRing 2s infinite',
                  }}
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    color: 'var(--text-primary)',
                    fontSize: 13.5,
                    fontWeight: 500,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {displayName}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: isMemberOwner ? 'var(--accent-purple-bright)' : 'var(--text-muted)',
                    fontWeight: isMemberOwner ? 600 : 400,
                    letterSpacing: isMemberOwner ? '0.05em' : 'normal',
                  }}
                >
                  {isMemberOwner ? '◍ 房主' : '成员'}
                </div>
              </div>
            </div>

            {isOwner && !isMemberOwner && onKickMember && (
              <button
                onClick={() => onKickMember(member.userId)}
                className="btn btn-danger-ghost btn-sm"
                style={{ padding: '4px 10px', fontSize: 11 }}
              >
                踢出
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default MemberList;
