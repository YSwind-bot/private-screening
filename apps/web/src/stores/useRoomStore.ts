import { create } from 'zustand';
import { useUserStore } from './useUserStore';

type RoomStatus = 'waiting' | 'playing' | 'paused' | 'ended';

interface RoomMember {
  id: string;
  roomId: string;
  userId: string;
  username: string;
  userRole: 'owner' | 'member';
  audioEnabled: boolean;
  videoEnabled: boolean;
  streamId?: string;
  joinedAt: string;
}

interface Room {
  id: string;
  name: string;
  ownerId: string;
  status: RoomStatus;
  maxMembers: number;
  currentMembers: number;
  videoId?: string;
  createdAt: string;
  updatedAt: string;
}

interface RoomState {
  roomId: string | null;
  roomName: string;
  status: RoomStatus;
  members: RoomMember[];
  isOwner: boolean;
  setRoom: (room: Room) => void;
  setMembers: (members: RoomMember[]) => void;
  addMember: (member: RoomMember) => void;
  removeMember: (userId: string) => void;
  updateStatus: (status: RoomStatus) => void;
  reset: () => void;
}

const initialState = {
  roomId: null,
  roomName: '',
  status: 'waiting' as RoomStatus,
  members: [] as RoomMember[],
  isOwner: false,
};

export const useRoomStore = create<RoomState>()((set) => ({
  ...initialState,
  setRoom: (room: Room) => {
    const currentUserId = useUserStore.getState().userId;
    set({
      roomId: room.id,
      roomName: room.name,
      status: room.status,
      isOwner: currentUserId === room.ownerId,
    });
  },
  setMembers: (members: RoomMember[]) => set({ members }),
  addMember: (member: RoomMember) =>
    set((state) => ({
      members: [...state.members, member],
    })),
  removeMember: (userId: string) =>
    set((state) => ({
      members: state.members.filter((m) => m.userId !== userId),
    })),
  updateStatus: (status: RoomStatus) => set({ status }),
  reset: () => set(initialState),
}));

export type { RoomMember, RoomStatus, Room };
