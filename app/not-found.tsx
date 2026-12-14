import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">
        404
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
        This page does not exist
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        The cash forecast is still one click away.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
      >
        Back to the dashboard
      </Link>
    </div>
  );
}
