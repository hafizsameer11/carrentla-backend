import { PutObjectCommand, GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { env } from './env';

const isConfigured = Boolean(env.s3.endpoint && env.s3.accessKey && env.s3.secretKey);

const client = isConfigured
  ? new S3Client({
      endpoint: env.s3.endpoint,
      region: env.s3.region,
      forcePathStyle: env.s3.forcePathStyle,
      credentials: { accessKeyId: env.s3.accessKey, secretAccessKey: env.s3.secretKey },
    })
  : null;

const MAX_BYTES = 200 * 1024 * 1024; // 200MB guard for video

export type PresignResult = { uploadUrl: string; remoteUrl: string; key: string };

/**
 * Generate a presigned PUT URL for a media object. Returns a deterministic key
 * and the public URL the client should store once the upload completes.
 */
export async function presignUpload(params: {
  sessionId: string;
  mediaId: string;
  kind: 'PHOTO' | 'VIDEO' | string;
  contentType?: string;
}): Promise<PresignResult> {
  const ext = params.kind === 'VIDEO' || params.kind === 'video' ? 'mp4' : 'jpg';
  const key = `sessions/${params.sessionId}/${params.mediaId}.${ext}`;

  if (!client) {
    // Storage not configured (e.g. local dev without MinIO): return a stub.
    return { uploadUrl: '', remoteUrl: '', key };
  }

  const command = new PutObjectCommand({
    Bucket: env.s3.bucket,
    Key: key,
    ContentType: params.contentType ?? (ext === 'mp4' ? 'video/mp4' : 'image/jpeg'),
  });
  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 900 });
  const remoteUrl = env.s3.publicUrl ? `${env.s3.publicUrl}/${key}` : key;
  return { uploadUrl, remoteUrl, key };
}

/** Generate a presigned GET URL for retrieving a stored object. */
export async function presignDownload(key: string): Promise<string> {
  if (!client) return '';
  const command = new GetObjectCommand({ Bucket: env.s3.bucket, Key: key });
  return getSignedUrl(client, command, { expiresIn: 900 });
}

export const storageConfigured = isConfigured;
export const MAX_UPLOAD_BYTES = MAX_BYTES;
