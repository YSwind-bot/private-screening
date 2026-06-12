export type UserRole = 'owner' | 'member';

export interface User {
  id: string;
  username: string;
  email?: string;
  avatar?: string;
  createdAt: string;
}

export interface RoomMember {
  id: string;
  roomId: string;
  userId: string;
  username: string;
  userRole: UserRole;
  audioEnabled: boolean;
  videoEnabled: boolean;
  streamId?: string;
  joinedAt: string;
}

export interface AuthTokenPayload {
  userId: string;
  username: string;
  exp: number;
}
