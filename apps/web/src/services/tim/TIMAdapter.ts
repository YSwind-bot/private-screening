/**
 * TIM SDK 适配层
 * 使用模拟/降级模式，真实 SDK 调用失败时 fallback 到 mock
 * sendCustomMessage 用于发送同步信令
 * onMessageReceived 内部区分文本消息和自定义消息（同步信令）
 */

export interface ITIMAdapter {
  init(config: { appId: number }): Promise<void>;
  login(opts: { userId: string; userSig: string }): Promise<void>;
  logout(): Promise<void>;
  joinGroup(groupId: string): Promise<void>;
  leaveGroup(groupId: string): Promise<void>;
  sendTextMessage(groupId: string, text: string): Promise<void>;
  sendCustomMessage(groupId: string, data: any): Promise<void>;
  onMessageReceived(callback: (messages: any[]) => void): void;
  destroy(): Promise<void>;
}

export interface TIMTextMessage {
  type: 'text';
  groupId: string;
  from: string;
  text: string;
  timestamp: number;
}

export interface TIMCustomMessage {
  type: 'custom';
  groupId: string;
  from: string;
  data: {
    businessID: string;
    data: any;
  };
  timestamp: number;
}

export type TIMMessage = TIMTextMessage | TIMCustomMessage;

type MessageCallback = (messages: TIMMessage[]) => void;

export class TIMAdapter implements ITIMAdapter {
  private userId: string | null = null;
  private loggedIn: boolean = false;
  private joinedGroups: Set<string> = new Set();
  private messageCallbacks: Set<MessageCallback> = new Set();
  private sdkInstance: any = null;
  private useMock: boolean = false;

  async init(config: { appId: number }): Promise<void> {
    // appId 已传入 TIM.create()

    try {
      const TIM = await this.loadSDK();
      if (TIM) {
        this.sdkInstance = TIM.create({ SDKAppID: config.appId });
        console.log('[TIMAdapter] Real SDK initialized, appId:', config.appId);
      } else {
        this.useMock = true;
        console.log('[TIMAdapter] SDK not available, using mock mode');
      }
    } catch {
      this.useMock = true;
      console.log('[TIMAdapter] SDK load failed, falling back to mock mode');
    }
  }

  async login(opts: { userId: string; userSig: string }): Promise<void> {
    this.userId = opts.userId;

    try {
      if (this.sdkInstance && !this.useMock) {
        // 真实 SDK 登录
        const res = await this.sdkInstance.login({
          userID: opts.userId,
          userSig: opts.userSig,
        });
        if (res.data?.repeat) {
          console.log('[TIMAdapter] Already logged in, reconnected');
        }
        console.log('[TIMAdapter] Logged in via real SDK:', opts.userId);
      } else {
        console.log('[TIMAdapter] [Mock] Logged in:', opts.userId);
      }

      this.loggedIn = true;
    } catch (err) {
      console.warn('[TIMAdapter] Real SDK login failed, using mock:', err);
      this.useMock = true;
      this.loggedIn = true;
      console.log('[TIMAdapter] [Mock] Logged in:', opts.userId);
    }
  }

  async logout(): Promise<void> {
    try {
      if (this.sdkInstance && !this.useMock && this.loggedIn) {
        await this.sdkInstance.logout();
        console.log('[TIMAdapter] Logged out via real SDK');
      } else if (this.loggedIn) {
        console.log('[TIMAdapter] [Mock] Logged out');
      }
    } catch (err) {
      console.warn('[TIMAdapter] Real SDK logout failed:', err);
    }

    this.loggedIn = false;
    this.userId = null;
    this.joinedGroups.clear();
  }

  async joinGroup(groupId: string): Promise<void> {
    try {
      if (this.sdkInstance && !this.useMock) {
        const res = await this.sdkInstance.joinGroup({ groupID: groupId });
        console.log('[TIMAdapter] Joined group via real SDK:', groupId, 'success:', res.data?.successStatus);
      } else {
        console.log('[TIMAdapter] [Mock] Joined group:', groupId);
      }

      this.joinedGroups.add(groupId);
    } catch (err) {
      console.warn('[TIMAdapter] Real SDK joinGroup failed, using mock:', err);
      this.joinedGroups.add(groupId);
      console.log('[TIMAdapter] [Mock] Joined group:', groupId);
    }
  }

  async leaveGroup(groupId: string): Promise<void> {
    try {
      if (this.sdkInstance && !this.useMock) {
        await this.sdkInstance.quitGroup(groupId);
        console.log('[TIMAdapter] Left group via real SDK:', groupId);
      } else {
        console.log('[TIMAdapter] [Mock] Left group:', groupId);
      }
    } catch (err) {
      console.warn('[TIMAdapter] Real SDK leaveGroup failed:', err);
    }

    this.joinedGroups.delete(groupId);
  }

  async sendTextMessage(groupId: string, text: string): Promise<void> {
    if (!this.loggedIn) {
      console.warn('[TIMAdapter] Not logged in, cannot send message');
      return;
    }

    try {
      if (this.sdkInstance && !this.useMock) {
        const message = this.sdkInstance.createTextMessage({
          to: groupId,
          conversationType: this.sdkInstance.TYPES.CONV_GROUP,
          payload: { text },
        });
        await this.sdkInstance.sendMessage(message);
        console.log('[TIMAdapter] Sent text message via real SDK to:', groupId);
      } else {
        console.log('[TIMAdapter] [Mock] Sent text message to:', groupId, ':', text);
        // Mock 模式下触发本地消息回调（模拟自己发送的消息）
        this.notifyMessageCallbacks([
          {
            type: 'text',
            groupId,
            from: this.userId || 'unknown',
            text,
            timestamp: Date.now(),
          },
        ]);
      }
    } catch (err) {
      console.warn('[TIMAdapter] Real SDK sendTextMessage failed:', err);
      // Fallback: mock 发送
      this.notifyMessageCallbacks([
        {
          type: 'text',
          groupId,
          from: this.userId || 'unknown',
          text,
          timestamp: Date.now(),
        },
      ]);
    }
  }

  async sendCustomMessage(groupId: string, data: any): Promise<void> {
    if (!this.loggedIn) {
      console.warn('[TIMAdapter] Not logged in, cannot send custom message');
      return;
    }

    try {
      if (this.sdkInstance && !this.useMock) {
        const message = this.sdkInstance.createCustomMessage({
          to: groupId,
          conversationType: this.sdkInstance.TYPES.CONV_GROUP,
          payload: { data: JSON.stringify(data) },
        });
        await this.sdkInstance.sendMessage(message);
        console.log('[TIMAdapter] Sent custom message via real SDK to:', groupId);
      } else {
        console.log('[TIMAdapter] [Mock] Sent custom message to:', groupId, ':', JSON.stringify(data));
        // Mock 模式下触发本地消息回调
        this.notifyMessageCallbacks([
          {
            type: 'custom',
            groupId,
            from: this.userId || 'unknown',
            data,
            timestamp: Date.now(),
          },
        ]);
      }
    } catch (err) {
      console.warn('[TIMAdapter] Real SDK sendCustomMessage failed:', err);
      // Fallback: mock 发送
      this.notifyMessageCallbacks([
        {
          type: 'custom',
          groupId,
          from: this.userId || 'unknown',
          data,
          timestamp: Date.now(),
        },
      ]);
    }
  }

  onMessageReceived(callback: MessageCallback): void {
    this.messageCallbacks.add(callback);

    // 如果使用真实 SDK，注册 SDK 事件
    if (this.sdkInstance && !this.useMock) {
      this.sdkInstance.on(this.sdkInstance.EVENT.MESSAGE_RECEIVED, (event: any) => {
        const messages = this.convertSDKMessages(event.data);
        callback(messages);
      });
    }
  }

  async destroy(): Promise<void> {
    try {
      // 离开所有群组
      for (const groupId of this.joinedGroups) {
        try {
          await this.leaveGroup(groupId);
        } catch {
          // 忽略
        }
      }

      // 登出
      await this.logout();

      // 销毁 SDK 实例
      if (this.sdkInstance) {
        this.sdkInstance.destroy();
        this.sdkInstance = null;
      }
    } catch (err) {
      console.warn('[TIMAdapter] Destroy failed:', err);
    }

    this.messageCallbacks.clear();
    console.log('[TIMAdapter] Destroyed');
  }

  // --- Internal helpers ---

  private notifyMessageCallbacks(messages: TIMMessage[]): void {
    this.messageCallbacks.forEach((cb) => {
      try {
        cb(messages);
      } catch (err) {
        console.error('[TIMAdapter] Error in message callback:', err);
      }
    });
  }

  private convertSDKMessages(sdkMessages: any[]): TIMMessage[] {
    return sdkMessages.map((msg) => {
      if (msg.type === 'TIMTextElem') {
        return {
          type: 'text' as const,
          groupId: msg.conversationID?.replace('GROUP_', '') || '',
          from: msg.from || '',
          text: msg.payload?.text || '',
          timestamp: msg.time || Date.now(),
        };
      } else if (msg.type === 'TIMCustomElem') {
        let customData: any = {};
        try {
          customData = JSON.parse(msg.payload?.data || '{}');
        } catch {
          customData = {};
        }
        return {
          type: 'custom' as const,
          groupId: msg.conversationID?.replace('GROUP_', '') || '',
          from: msg.from || '',
          data: customData,
          timestamp: msg.time || Date.now(),
        };
      }
      // 默认当作自定义消息处理
      return {
        type: 'custom' as const,
        groupId: '',
        from: msg.from || '',
        data: msg.payload || {},
        timestamp: msg.time || Date.now(),
      };
    });
  }

  private async loadSDK(): Promise<any> {
    try {
      const mod = await import('tim-js-sdk');
      const TIM = mod.default || mod;
      if (TIM && typeof TIM.create === 'function') {
        return TIM;
      }
      return null;
    } catch {
      return null;
    }
  }

  // --- Mock helpers（用于测试/模拟远程消息） ---

  /**
   * 模拟接收一条来自远程的文本消息
   */
  simulateTextMessage(from: string, groupId: string, text: string): void {
    this.notifyMessageCallbacks([
      {
        type: 'text',
        groupId,
        from,
        text,
        timestamp: Date.now(),
      },
    ]);
  }

  /**
   * 模拟接收一条来自远程的自定义消息（同步信令等）
   */
  simulateCustomMessage(from: string, groupId: string, data: any): void {
    this.notifyMessageCallbacks([
      {
        type: 'custom',
        groupId,
        from,
        data,
        timestamp: Date.now(),
      },
    ]);
  }
}

export function createTIMAdapter(): ITIMAdapter {
  return new TIMAdapter();
}
