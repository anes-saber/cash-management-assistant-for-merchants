import Link from "next/link";

import { APP_NAME } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white/60">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>{APP_NAME} advises; it never moves money.</p>
        <p>
          Synthetic Algerian data — not representative of the merchant
          population.{" "}
          <Link
            href="/about"
            className="font-medium text-slate-700 underline-offset-2 hover:underline"
          >
            Limits
          </Link>
        </p>
      </div>
    </footer>
  );
}
