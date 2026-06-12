import { create } from 'zustand';

interface VideoState {
  videoUrl: string | null;
  videoTitle: string;
  isPlaying: boolean;
  playbackTime: number;
  duration: number;
  setVideo: (url: string, title: string) => void;
  setPlaying: (playing: boolean) => void;
  setPlaybackTime: (time: number) => void;
  setDuration: (duration: number) => void;
  reset: () => void;
}

const initialState = {
  videoUrl: null as string | null,
  videoTitle: '',
  isPlaying: false,
  playbackTime: 0,
  duration: 0,
};

export const useVideoStore = create<VideoState>()((set) => ({
  ...initialState,
  setVideo: (url: string, title: string) =>
    set({ videoUrl: url, videoTitle: title, playbackTime: 0, isPlaying: false }),
  setPlaying: (playing: boolean) => set({ isPlaying: playing }),
  setPlaybackTime: (time: number) => set({ playbackTime: time }),
  setDuration: (duration: number) => set({ duration }),
  reset: () => set(initialState),
}));
