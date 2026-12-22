"use client";

import { getSupabase } from "@/lib/supabase/client";

export const AVATAR_BUCKET = "avatars";
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024; // what we accept from the user, before resizing
const AVATAR_SIZE = 256;

/** Fired on window after the signed-in user's profile changes, so the sidebar can refresh. */
export const PROFILE_UPDATED_EVENT = "kash:profile-updated";

export function avatarUrl(path: string | null | undefined) {
  if (!path) return null;
  return getSupabase().storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
}

export function initialsOf(name: string | null | undefined) {
  return (name || "?").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

/** Centre-crops an image file to a square and scales it to 256px, returned as WebP (JPEG fallback). */
export async function squareResize(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn't process this image.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();
  const toBlob = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.88));
  const blob = (await toBlob("image/webp")) ?? (await toBlob("image/jpeg"));
  if (!blob) throw new Error("Your browser couldn't process this image.");
  return blob;
}
