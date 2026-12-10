import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";

const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_VIDEO_MIME_TYPES = new Set(["video/mp4", "video/webm"]);
const MAX_IMAGE_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_VIDEO_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
};

export interface UploadResult {
  id: string;
  url: string;
  filename: string;
  mimeType: string;
  size: number;
}

interface CloudinaryCreds {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

async function getCloudinaryCreds(): Promise<CloudinaryCreds> {
  if (env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret) {
    return {
      cloudName: env.cloudinaryCloudName.trim(),
      apiKey: env.cloudinaryApiKey.trim(),
      apiSecret: env.cloudinaryApiSecret.trim(),
    };
  }

  const rows = await prisma.setting.findMany({
    where: {
      key: { in: ["cloudinaryCloudName", "cloudinaryApiKey", "cloudinaryApiSecret"] },
    },
  });
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value.trim()]));
  return {
    cloudName: env.cloudinaryCloudName.trim() || map.cloudinaryCloudName || "",
    apiKey: env.cloudinaryApiKey.trim() || map.cloudinaryApiKey || "",
    apiSecret: env.cloudinaryApiSecret.trim() || map.cloudinaryApiSecret || "",
  };
}

export async function getStorageStatus() {
  const creds = await getCloudinaryCreds();
  const cloudinaryConfigured = Boolean(creds.cloudName && creds.apiKey && creds.apiSecret);
  const activeProvider =
    env.storageProvider === "cloudinary" || cloudinaryConfigured
      ? "cloudinary"
      : env.storageProvider;
  return {
    provider: activeProvider,
    cloudinaryConfigured,
    cloudName: creds.cloudName || null,
  };
}

function signCloudinaryParams(params: Record<string, string>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return crypto.createHash("sha1").update(`${toSign}${apiSecret}`).digest("hex");
}

async function uploadToCloudinary(
  buffer: Buffer,
  mimeType: string,
  publicIdBase: string,
  creds: CloudinaryCreds,
  resourceType: "image" | "video" = "image"
): Promise<{ url: string; publicId: string }> {
  const folder = "dhamaka24x7";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = signCloudinaryParams(
    { folder, public_id: publicIdBase, timestamp },
    creds.apiSecret
  );

  const dataUri = `data:${mimeType};base64,${buffer.toString("base64")}`;
  const form = new FormData();
  form.append("file", dataUri);
  form.append("api_key", creds.apiKey);
  form.append("timestamp", timestamp);
  form.append("folder", folder);
  form.append("public_id", publicIdBase);
  form.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(creds.cloudName)}/${resourceType}/upload`,
    { method: "POST", body: form, signal: AbortSignal.timeout(30_000) }
  );
  const data = (await res.json()) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  };

  if (!res.ok || !data.secure_url || !data.public_id) {
    throw new Error(data.error?.message || "Cloudinary upload failed.");
  }

  return { url: data.secure_url, publicId: data.public_id };
}

async function deleteFromCloudinary(
  publicId: string,
  creds: CloudinaryCreds,
  resourceType: "image" | "video" = "image"
): Promise<void> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = signCloudinaryParams({ public_id: publicId, timestamp }, creds.apiSecret);

  const form = new FormData();
  form.append("public_id", publicId);
  form.append("api_key", creds.apiKey);
  form.append("timestamp", timestamp);
  form.append("signature", signature);

  await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(creds.cloudName)}/${resourceType}/destroy`,
    { method: "POST", body: form }
  ).catch(() => {});
}

async function uploadMediaBuffer(
  buffer: Buffer,
  mimeType: string,
  kind: "image" | "video",
  alt?: string
): Promise<UploadResult> {
  const allowedSet = kind === "video" ? ALLOWED_VIDEO_MIME_TYPES : ALLOWED_IMAGE_MIME_TYPES;
  const maxBytes = kind === "video" ? MAX_VIDEO_FILE_SIZE : MAX_IMAGE_FILE_SIZE;
  if (!allowedSet.has(mimeType)) {
    throw new Error(
      kind === "video"
        ? "Only MP4 and WebM videos are allowed."
        : "Only JPG, PNG, and WebP images are allowed."
    );
  }
  if (buffer.byteLength > maxBytes) {
    throw new Error(
      kind === "video" ? "Video size exceeds 20 MB limit." : "File size exceeds 5 MB limit."
    );
  }

  const ext = EXT_BY_MIME[mimeType] ?? (kind === "video" ? ".mp4" : ".jpg");
  const baseId = `${Date.now()}-${crypto.randomUUID()}`;
  const randomName = `${baseId}${ext}`;

  const creds = await getCloudinaryCreds();
  const cloudinaryReady = Boolean(creds.cloudName && creds.apiKey && creds.apiSecret);

  let publicUrl: string;
  let storedFilename = randomName;

  if (env.storageProvider === "cloudinary" || cloudinaryReady) {
    if (!cloudinaryReady) {
      throw new Error(
        "Cloudinary is selected, but CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET is missing."
      );
    }
    const uploaded = await uploadToCloudinary(buffer, mimeType, baseId, creds, kind);
    publicUrl = uploaded.url;
    storedFilename = uploaded.publicId;
  } else if (env.storageProvider === "local") {
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, randomName), buffer);
    publicUrl = `/api/uploads/${randomName}`;
  } else {
    throw new Error(`Storage provider "${env.storageProvider}" is not configured yet.`);
  }

  const media = await prisma.media.create({
    data: {
      filename: storedFilename,
      url: publicUrl,
      alt: alt || null,
      mimeType,
      size: buffer.byteLength,
    },
  });

  return {
    id: media.id,
    url: media.url,
    filename: media.filename,
    mimeType: media.mimeType,
    size: media.size,
  };
}

/**
 * Storage abstraction layer for raw image Buffers (used by form uploads, RSS/source media, and AI images).
 */
export async function uploadImageBuffer(
  buffer: Buffer,
  mimeType: string,
  alt?: string
): Promise<UploadResult> {
  return uploadMediaBuffer(buffer, mimeType, "image", alt);
}

/**
 * Storage abstraction layer for raw video Buffers (used by form uploads and source news MP4/WebM clips).
 */
export async function uploadVideoBuffer(
  buffer: Buffer,
  mimeType: string,
  alt?: string
): Promise<UploadResult> {
  return uploadMediaBuffer(buffer, mimeType, "video", alt);
}

/**
 * Handles uploaded browser File objects (images, or MP4/WebM videos when allowVideo is enabled).
 */
export async function uploadImageFile(
  file: File,
  alt?: string,
  allowVideo = false
): Promise<UploadResult> {
  const isVideo = ALLOWED_VIDEO_MIME_TYPES.has(file.type);
  const isImage = ALLOWED_IMAGE_MIME_TYPES.has(file.type);

  if (!isImage && !(allowVideo && isVideo)) {
    throw new Error(
      allowVideo
        ? "Only JPG, PNG, WebP images or MP4/WebM videos are allowed."
        : "Only JPG, PNG, and WebP images are allowed."
    );
  }

  const maxBytes = isVideo ? MAX_VIDEO_FILE_SIZE : MAX_IMAGE_FILE_SIZE;
  if (file.size > maxBytes) {
    throw new Error(isVideo ? "Video size exceeds 20 MB limit." : "File size exceeds 5 MB limit.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  return uploadMediaBuffer(buffer, file.type, isVideo ? "video" : "image", alt);
}

export async function deleteStoredFile(mediaId: string): Promise<void> {
  const media = await prisma.media.findUnique({ where: { id: mediaId } });
  if (!media) return;

  if (media.url.startsWith("/uploads/") || media.url.startsWith("/api/uploads/")) {
    const fileName = path.basename(media.url);
    const filePath = path.join(process.cwd(), "public", "uploads", fileName);
    await fs.unlink(filePath).catch(() => {});
  } else if (media.url.includes("res.cloudinary.com") && media.filename) {
    const creds = await getCloudinaryCreds();
    if (creds.cloudName && creds.apiKey && creds.apiSecret) {
      const resourceType = media.mimeType.startsWith("video/") ? "video" : "image";
      await deleteFromCloudinary(media.filename, creds, resourceType);
    }
  }
  await prisma.media.delete({ where: { id: mediaId } });
}
