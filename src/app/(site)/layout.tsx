import Header from "@/components/Header";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
      <footer className="border-t border-line/60 py-6 text-center text-xs text-muted">
        © {new Date().getFullYear()} KASH-SAVE · MAKKDOM Marketing and Training Enterprise · Demo
      </footer>
    </>
  );
}
