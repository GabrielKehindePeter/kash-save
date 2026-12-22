import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2 text-lg font-bold tracking-wide">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-gold text-ink">₦</span>
          KASH-SAVE
        </Link>
        {children}
      </div>
    </main>
  );
}
