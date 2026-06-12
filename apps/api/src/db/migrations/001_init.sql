-- Users 表
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  email VARCHAR(100),
  avatar VARCHAR(500),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Rooms 表
CREATE TABLE rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(50) NOT NULL,
  owner_id UUID REFERENCES users(id),
  status VARCHAR(20) DEFAULT 'waiting',
  max_members INT DEFAULT 10,
  current_members INT DEFAULT 0,
  video_url TEXT,
  video_title VARCHAR(200),
  sync_playback_time BIGINT DEFAULT 0,
  sync_is_playing BOOLEAN DEFAULT false,
  sync_last_at BIGINT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Room Members 表
CREATE TABLE room_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id),
  user_role VARCHAR(20) DEFAULT 'member',
  audio_enabled BOOLEAN DEFAULT false,
  video_enabled BOOLEAN DEFAULT false,
  joined_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(room_id, user_id)
);

-- Videos 表
CREATE TABLE videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
  uploaded_by UUID REFERENCES users(id),
  title VARCHAR(200) NOT NULL,
  url TEXT NOT NULL,
  duration INT DEFAULT 0,
  format VARCHAR(20),
  source VARCHAR(20) DEFAULT 'url',
  created_at TIMESTAMP DEFAULT NOW()
);