import "server-only";
import { S3Client, PutObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";

// Credentials come from the environment only. (Earlier versions of this file
// contained a hard-coded fallback key pair — rotate those keys in Supabase.)
const bucketName = process.env.S3_BUCKET_NAME || "heyjohnry";
const endpoint = process.env.S3_ENDPOINT || "";
const region = process.env.S3_REGION || "ap-southeast-2";
const accessKeyId = process.env.S3_ACCESS_KEY_ID || "";
const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || "";

export const s3Client = new S3Client({
  region,
  endpoint,
  credentials: {
    accessKeyId,
    secretAccessKey,
  },
  forcePathStyle: true,
});

/**
 * Upload a file/buffer to the S3 bucket
 */
export async function uploadToS3(
  key: string,
  body: Buffer | Uint8Array | Blob | string,
  contentType = "image/png"
) {
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    Body: body,
    ContentType: contentType,
  });

  return await s3Client.send(command);
}

/**
 * List objects in the S3 bucket
 */
export async function listS3Objects(prefix?: string) {
  const command = new ListObjectsV2Command({
    Bucket: bucketName,
    Prefix: prefix,
  });

  const response = await s3Client.send(command);
  return response.Contents || [];
}

/**
 * Generate public URL for an asset in Supabase storage
 */
export function getPublicStorageUrl(key: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_STORAGE_URL || "";
  return `${baseUrl}/${key}`;
}
