/**
 * TRTC SDK 适配层
 * 由于 trtc-js-sdk 可能不存在真实 npm 包，使用模拟实现（mock）模式
 * 内部使用 EventEmitter 模式管理事件，真实 SDK 调用失败时 fallback 到 mock
 */

export interface IRTCAdapter {
  init(config: { appId: number }): Promise<void>;
  joinRoom(opts: { roomId: string; userId: string; userSig: string }): Promise<void>;
  leaveRoom(): Promise<void>;
  publishLocalStream(constraints: { audio: boolean; video: boolean }): Promise<MediaStream | null>;
  unpublishLocalStream(): Promise<void>;
  subscribeRemoteStream(userId: string): Promise<void>;
  muteLocalAudio(): void;
  unmuteLocalAudio(): void;
  muteLocalVideo(): void;
  unmuteLocalVideo(): void;
  on(event: string, callback: (...args: any[]) => void): void;
  off(event: string, callback: (...args: any[]) => void): void;
  destroy(): Promise<void>;
}

type EventCallback = (...args: any[]) => void;

export class TRTCAdapter implements IRTCAdapter {
  private appId: number | null = null;
  private roomId: string | null = null;
  private userId: string | null = null;
  private joined: boolean = false;
  private localStream: MediaStream | null = null;
  private remoteStreams: Map<string, MediaStream> = new Map();
  private audioEnabled: boolean = false;
  private videoEnabled: boolean = false;
  private listeners: Map<string, Set<EventCallback>> = new Map();
  private sdkInstance: any = null;
  private useMock: boolean = false;

  async init(config: { appId: number }): Promise<void> {
    this.appId = config.appId;

    try {
      // 尝试加载真实 TRTC SDK
      const TRTCCloud = await this.loadSDK();
      if (TRTCCloud) {
        this.sdkInstance = TRTCCloud;
        console.log('[TRTCAdapter] Real SDK initialized, appId:', config.appId);
      } else {
        this.useMock = true;
        console.log('[TRTCAdapter] SDK not available, using mock mode');
      }
    } catch {
      this.useMock = true;
      console.log('[TRTCAdapter] SDK load failed, falling back to mock mode');
    }
  }

  async joinRoom(opts: { roomId: string; userId: string; userSig: string }): Promise<void> {
    this.roomId = opts.roomId;
    this.userId = opts.userId;

    try {
      if (this.sdkInstance && !this.useMock) {
        // 真实 SDK 进房
        await this.sdkInstance.enterRoom({
          roomId: Number(opts.roomId),
          sdkAppId: this.appId,
          userId: opts.userId,
          userSig: opts.userSig,
        });
        console.log('[TRTCAdapter] Joined room via real SDK:', opts.roomId);
      } else {
        // Mock 模式
        console.log('[TRTCAdapter] [Mock] Joined room:', opts.roomId, 'userId:', opts.userId);
      }

      this.joined = true;
      this.emit('connected', { roomId: opts.roomId, userId: opts.userId });
    } catch (err) {
      console.warn('[TRTCAdapter] Real SDK joinRoom failed, using mock:', err);
      this.useMock = true;
      this.joined = true;
      console.log('[TRTCAdapter] [Mock] Joined room:', opts.roomId);
      this.emit('connected', { roomId: opts.roomId, userId: opts.userId });
    }
  }

  async leaveRoom(): Promise<void> {
    try {
      if (this.sdkInstance && !this.useMock && this.joined) {
        await this.sdkInstance.exitRoom();
        console.log('[TRTCAdapter] Left room via real SDK');
      } else if (this.joined) {
        console.log('[TRTCAdapter] [Mock] Left room:', this.roomId);
      }
    } catch (err) {
      console.warn('[TRTCAdapter] Real SDK leaveRoom failed:', err);
    }

    // 停止本地流
    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }

    this.joined = false;
    this.roomId = null;
    this.userId = null;
    this.emit('disconnected', {});
  }

  async publishLocalStream(constraints: { audio: boolean; video: boolean }): Promise<MediaStream | null> {
    try {
      if (this.sdkInstance && !this.useMock) {
        // 真实 SDK 推流
        const stream = await this.sdkInstance.startLocalStream(constraints);
        this.localStream = stream;
        this.audioEnabled = constraints.audio;
        this.videoEnabled = constraints.video;
        console.log('[TRTCAdapter] Published local stream via real SDK');
        return stream;
      }
    } catch (err) {
      console.warn('[TRTCAdapter] Real SDK publishLocalStream failed, trying getUserMedia:', err);
    }

    // Mock 模式：尝试使用浏览器 getUserMedia
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: constraints.audio,
          video: constraints.video,
        });
        this.audioEnabled = constraints.audio;
        this.videoEnabled = constraints.video;
        console.log('[TRTCAdapter] [Mock] Published local stream via getUserMedia');
        this.emit('localStreamPublished', { stream: this.localStream, userId: this.userId });
        return this.localStream;
      }
    } catch (mediaErr) {
      console.warn('[TRTCAdapter] getUserMedia failed:', mediaErr);
    }

    // 最终 fallback：无媒体流
    console.log('[TRTCAdapter] [Mock] No media stream available, publishing null');
    this.audioEnabled = false;
    this.videoEnabled = false;
    this.emit('localStreamPublished', { stream: null, userId: this.userId });
    return null;
  }

  async unpublishLocalStream(): Promise<void> {
    try {
      if (this.sdkInstance && !this.useMock) {
        await this.sdkInstance.stopLocalStream();
        console.log('[TRTCAdapter] Unpublished local stream via real SDK');
      } else {
        console.log('[TRTCAdapter] [Mock] Unpublished local stream');
      }
    } catch (err) {
      console.warn('[TRTCAdapter] Real SDK unpublishLocalStream failed:', err);
    }

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }
    this.audioEnabled = false;
    this.videoEnabled = false;
    this.emit('localStreamUnpublished', {});
  }

  async subscribeRemoteStream(userId: string): Promise<void> {
    try {
      if (this.sdkInstance && !this.useMock) {
        await this.sdkInstance.startRemoteStream({ userId });
        console.log('[TRTCAdapter] Subscribed remote stream via real SDK, userId:', userId);
      } else {
        console.log('[TRTCAdapter] [Mock] Subscribed remote stream, userId:', userId);
        // 模拟创建一个空的 MediaStream
        const mockStream = new MediaStream();
        this.remoteStreams.set(userId, mockStream);
        this.emit('remoteStreamAdded', { userId, stream: mockStream });
      }
    } catch (err) {
      console.warn('[TRTCAdapter] Subscribe remote stream failed:', err);
      // Mock fallback
      const mockStream = new MediaStream();
      this.remoteStreams.set(userId, mockStream);
      this.emit('remoteStreamAdded', { userId, stream: mockStream });
    }
  }

  muteLocalAudio(): void {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((track) => {
        track.enabled = false;
      });
    }
    this.audioEnabled = false;
    console.log('[TRTCAdapter] Local audio muted');
    this.emit('audioMuted', { userId: this.userId });
  }

  unmuteLocalAudio(): void {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });
    }
    this.audioEnabled = true;
    console.log('[TRTCAdapter] Local audio unmuted');
    this.emit('audioUnmuted', { userId: this.userId });
  }

  muteLocalVideo(): void {
    if (this.localStream) {
      this.localStream.getVideoTracks().forEach((track) => {
        track.enabled = false;
      });
    }
    this.videoEnabled = false;
    console.log('[TRTCAdapter] Local video muted');
    this.emit('videoMuted', { userId: this.userId });
  }

  unmuteLocalVideo(): void {
    if (this.localStream) {
      this.localStream.getVideoTracks().forEach((track) => {
        track.enabled = true;
      });
    }
    this.videoEnabled = true;
    console.log('[TRTCAdapter] Local video unmuted');
    this.emit('videoUnmuted', { userId: this.userId });
  }

  on(event: string, callback: EventCallback): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
  }

  off(event: string, callback: EventCallback): void {
    this.listeners.get(event)?.delete(callback);
  }

  async destroy(): Promise<void> {
    try {
      await this.leaveRoom();
    } catch {
      // 忽略清理错误
    }
    this.listeners.clear();
    this.remoteStreams.clear();
    this.sdkInstance = null;
    console.log('[TRTCAdapter] Destroyed');
  }

  // --- Internal helpers ---

  private emit(event: string, ...args: any[]): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach((cb) => {
        try {
          cb(...args);
        } catch (err) {
          console.error(`[TRTCAdapter] Error in event listener for "${event}":`, err);
        }
      });
    }
  }

  private async loadSDK(): Promise<any> {
    try {
      // 动态尝试导入 trtc-js-sdk
      // 使用 any 类型避免 SDK 类型定义不匹配问题
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mod: any = await import('trtc-js-sdk');
      const TRTCDefault = mod.default || mod;
      if (TRTCDefault && typeof TRTCDefault === 'function') {
        const instance = new TRTCDefault();
        return instance;
      } else if (TRTCDefault && typeof TRTCDefault.create === 'function') {
        const instance = TRTCDefault.create();
        return instance;
      }
      return null;
    } catch {
      return null;
    }
  }

  // 获取当前状态（供外部查询）
  isAudioEnabled(): boolean {
    return this.audioEnabled;
  }

  isVideoEnabled(): boolean {
    return this.videoEnabled;
  }

  getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  getRemoteStreams(): Map<string, MediaStream> {
    return new Map(this.remoteStreams);
  }
}

export function createTRTCAdapter(): IRTCAdapter {
  return new TRTCAdapter();
}
