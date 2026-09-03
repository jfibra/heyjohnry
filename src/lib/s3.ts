import { S3Client, PutObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";

const bucketName = process.env.S3_BUCKET_NAME || "heyjohnry";
const endpoint = process.env.S3_ENDPOINT || "https://aatnogirkheaivvtheva.storage.supabase.co/storage/v1/s3";
const region = process.env.S3_REGION || "ap-southeast-2";
const accessKeyId = process.env.S3_ACCESS_KEY_ID || "cc7d2e5f7f22ec868f26739409dc2868";
const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || "16853bccee0687c1d8aa814476ebef17115a9970ca83cfd1eef8472bd910d71c";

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
  const baseUrl = process.env.NEXT_PUBLIC_STORAGE_URL || "https://aatnogirkheaivvtheva.supabase.co/storage/v1/object/public/heyjohnry";
  return `${baseUrl}/${key}`;
}
