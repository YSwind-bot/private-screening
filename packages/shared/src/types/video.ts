export type VideoSource = 'url' | 'upload';

export interface Video {
  id: string;
  roomId: string;
  uploadedBy: string;
  title: string;
  url: string;
  duration: number;     // 秒
  format: string;
  source: VideoSource;
  createdAt: string;
}

export interface VideoUploadRequest {
  title: string;
  file?: File;
  url?: string;
  source: VideoSource;
}
