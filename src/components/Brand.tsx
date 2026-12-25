import Image from "next/image";
import Link from "next/link";

// Approved artwork lives in /public/logo. The full logo is 987×252 and the mark is 216×236.

/** The full KASH-SAVE logo (padlock + wordmark), linked to the home page. */
export default function Brand({ className = "h-9", href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} aria-label="KASH-SAVE home" className="inline-flex shrink-0 items-center">
      <Image src="/logo/logo-on-dark.svg" alt="KASH-SAVE Security Vault" width={987} height={252} loading="eager" className={`w-auto ${className}`} />
    </Link>
  );
}

/** The padlock mark on its own, for tight spaces. */
export function BrandMark({ className = "h-8" }: { className?: string }) {
  return <Image src="/logo/mark-gold.svg" alt="" width={216} height={236} className={`w-auto ${className}`} />;
}
