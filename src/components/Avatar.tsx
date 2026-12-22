"use client";

import Image from "next/image";
import { avatarUrl, initialsOf } from "@/lib/avatar";

type Props = { path?: string | null; name?: string | null; size?: number; className?: string };

/** Profile picture, falling back to the user's initials. */
export default function Avatar({ path, name, size = 36, className = "" }: Props) {
  const url = avatarUrl(path);
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gold/15 font-semibold text-gold ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {url ? (
        // Served straight from Supabase Storage; already resized to 256px on upload.
        <Image src={url} alt={name ? `${name}'s profile picture` : "Profile picture"} fill sizes={`${size}px`} unoptimized className="object-cover" />
      ) : (
        <span aria-hidden>{initialsOf(name)}</span>
      )}
    </span>
  );
}
