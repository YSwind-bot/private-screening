import crypto from 'crypto';
import zlib from 'zlib';

/**
 * Generate Tencent Cloud TRTC UserSig using HMAC-SHA256 algorithm.
 * Reference: https://cloud.tencent.com/document/product/647/17275
 */
export const genUserSig = (
  sdkAppId: number,
  userId: string,
  secretKey: string,
  expireTime: number = 86400
): string => {
  const currTime = Math.floor(Date.now() / 1000);

  // Build the string to sign: connection fields in specific order
  const stringToSign =
    'TLS.identifier:' + userId +
    '\nTLS.sdkappid:' + sdkAppId +
    '\nTLS.expire:' + expireTime +
    '\nTLS.time:' + currTime +
    '\n';

  // Generate HMAC-SHA256 signature
  const sig = crypto
    .createHmac('sha256', secretKey)
    .update(stringToSign)
    .digest('base64');

  // Build the document content
  const docContent = {
    'TLS.ver': '2.0',
    'TLS.identifier': userId,
    'TLS.sdkappid': sdkAppId,
    'TLS.expire': expireTime,
    'TLS.time': currTime,
    'TLS.sig': sig,
    'TLS.cloud_cluster': '',
  };

  // Serialize to JSON then base64 encode
  const jsonStr = JSON.stringify(docContent);
  const base64Doc = Buffer.from(jsonStr, 'utf-8').toString('base64');

  // Compress using zlib deflateRaw, then base64 encode
  const compressed = zlib.deflateRawSync(Buffer.from(base64Doc, 'utf-8'));
  const userSig = compressed.toString('base64');

  return userSig;
};

/**
 * Generate TRTC UserSig with environment variable defaults
 */
export const genTRTCUserSig = (
  userId: string,
  expireTime: number = 86400
): { appId: number; userSig: string; userId: string } => {
  const sdkAppId = parseInt(process.env['TRTC_APP_ID'] || '0', 10);
  const secretKey = process.env['TRTC_SECRET_KEY'] || '';

  if (!sdkAppId || !secretKey || secretKey === 'placeholder') {
    // Return a mock response when TRTC is not configured (local dev mode)
    return {
      appId: sdkAppId || 0,
      userId,
      userSig: 'mock-user-sig-for-local-dev',
    };
  }

  const userSig = genUserSig(sdkAppId, userId, secretKey, expireTime);

  return {
    appId: sdkAppId,
    userId,
    userSig,
  };
};