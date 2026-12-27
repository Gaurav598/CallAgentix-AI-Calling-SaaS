import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { SiteBackdrop } from "@/components/ui/atmosphere";

export default function NotFound() {
  return (
    <main className="min-h-screen relative flex items-center justify-center px-6 py-20">
      <SiteBackdrop />
      <div className="panel max-w-md w-full rounded-[28px] p-8 sm:p-10 text-center">
        <div className="flex justify-center mb-6">
          <Logo size="md" />
        </div>
        <p className="section-label mb-2">404</p>
        <h1 className="headline text-3xl sm:text-4xl mb-3">
          Page not found
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed mb-7">
          The route you requested doesn&apos;t exist. Head back to the product
          overview or open your calling workspace.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/" className="btn-primary justify-center">
            Back home
          </Link>
          <Link href="/workspace" className="btn-secondary justify-center">
            Open workspace
          </Link>
        </div>
      </div>
    </main>
  );
}
