import { create } from 'zustand';

export interface ChatMessage {
  id: string;
  userId: string;
  username: string;
  content: string;
  timestamp: number;
}

interface ChatState {
  messages: ChatMessage[];
  addMessage: (msg: ChatMessage) => void;
  addMessages: (msgs: ChatMessage[]) => void;
  clearMessages: () => void;
}

export const useChatStore = create<ChatState>()((set) => ({
  messages: [],
  addMessage: (msg: ChatMessage) =>
    set((state) => {
      if (state.messages.some((m) => m.id === msg.id)) return state;
      return { messages: [...state.messages, msg] };
    }),
  addMessages: (msgs: ChatMessage[]) =>
    set((state) => {
      if (msgs.length === 0) return state;
      const seen = new Set(state.messages.map((m) => m.id));
      const newMsgs = msgs.filter((m) => !seen.has(m.id));
      if (newMsgs.length === 0) return state;
      const merged = [...state.messages, ...newMsgs];
      merged.sort((a, b) => a.timestamp - b.timestamp);
      return { messages: merged };
    }),
  clearMessages: () => set({ messages: [] }),
}));
