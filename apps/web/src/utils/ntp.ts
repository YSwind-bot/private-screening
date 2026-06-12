/**
 * NTP 时间校准工具类
 * 通过与服务器多次采样取中位数，计算客户端与服务器的时间偏移量
 * 用于视频同步中的延迟补偿
 */

export class NTPSynchronizer {
  private offset: number = 0;
  private calibrated: boolean = false;

  /**
   * 执行校准（多次采样取中位数）
   * @param apiUrl API 基础地址
   * @param samples 采样次数，默认 5 次
   */
  async calibrate(apiUrl: string, samples: number = 5): Promise<void> {
    const offsets: number[] = [];

    for (let i = 0; i < samples; i++) {
      try {
        const t1 = Date.now();
        const response = await fetch(`${apiUrl}/sync/ntp-sync`);
        const t4 = Date.now();

        if (!response.ok) {
          console.warn(`[NTP] Sample ${i + 1} failed: HTTP ${response.status}`);
          continue;
        }

        const json = await response.json();
        // 后端返回 { success, data: { serverTime, ... } } 格式
        const payload = json.data || json;
        const serverTime: number = payload.serverTime;

        // NTP 算法估算：
        // 请求发送时间 t1, 服务器收到并响应时间 serverTime, 客户端收到时间 t4
        // 假设上下行延迟对称，单程延迟 = (t4 - t1) / 2
        // 服务器在响应时的时间 ≈ serverTime + (处理延迟，通常忽略)
        // 客户端在 t4 时刻的服务器时间 ≈ serverTime + (t4 - t1) / 2
        const roundTrip = t4 - t1;
        const estimatedServerTimeAtT4 = serverTime + roundTrip / 2;
        const offset = estimatedServerTimeAtT4 - t4;

        offsets.push(offset);
      } catch (err) {
        console.warn(`[NTP] Sample ${i + 1} failed:`, err);
      }

      // 采样间隔，避免连续请求过快
      if (i < samples - 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    if (offsets.length === 0) {
      console.warn('[NTP] All calibration samples failed, using offset 0');
      this.offset = 0;
      this.calibrated = false;
      return;
    }

    // 取中位数作为 offset（比平均值更抗干扰）
    offsets.sort((a, b) => a - b);
    const medianIndex = Math.floor(offsets.length / 2);
    this.offset = offsets[medianIndex] ?? 0;
    this.calibrated = true;

    console.log(
      `[NTP] Calibrated with ${offsets.length} samples, offset: ${this.offset}ms`,
      `samples: [${offsets.join(', ')}]`,
    );
  }

  /**
   * 获取同步时间（客户端时间 + 偏移量 ≈ 服务器时间）
   */
  now(): number {
    return Date.now() + this.offset;
  }

  /**
   * 获取当前偏移量
   */
  getOffset(): number {
    return this.offset;
  }

  /**
   * 是否已完成校准
   */
  isCalibrated(): boolean {
    return this.calibrated;
  }

  /**
   * 重置校准状态
   */
  reset(): void {
    this.offset = 0;
    this.calibrated = false;
  }
}

/** 全局 NTP 同步实例 */
export const ntpSync = new NTPSynchronizer();
