import { useQuery } from "@tanstack/react-query";
import { healthSchema } from "@lift-tracker/contracts";
import { ApiError, request } from "./api";

function getHealth(signal: AbortSignal) {
  return request("/health", healthSchema, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
}

export function Status() {
  const { isFetching, isError, error, refetch } = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => getHealth(signal),
    retry: false,
  });
  const title = isFetching
    ? "Checking connection…"
    : isError
      ? "Connection unavailable"
      : "All systems ready";
  const detail = isFetching
    ? "Contacting the local server."
    : !isError
      ? "The local API and SQLite database are connected."
      : error instanceof ApiError && error.code === "DATABASE_UNAVAILABLE"
        ? "The server is running but cannot reach SQLite."
        : "Check that the local server is running and try again.";
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5 py-10">
      <header className="mb-5 flex items-center justify-between">
        <span className="text-xl font-extrabold tracking-tight">Lift Tracker</span>
        <span className="font-mono text-xs uppercase tracking-widest text-slate-600">
          System status
        </span>
      </header>
      <section className="overflow-hidden rounded-3xl bg-white shadow-lg shadow-slate-200/60 ring-1 ring-slate-200">
        <div className="blueprint flex h-44 items-center justify-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 260 96"
            width="260"
            className="max-w-[80%]"
            fill="white"
          >
            <path d="M6 44h248v8H6z" />
            {[0, 1].map((i) => (
              <g
                key={i}
                transform={i ? "translate(260) scale(-1 1)" : undefined}
                stroke="#173bbe"
                strokeWidth="3"
              >
                <rect x="19" y="26" width="15" height="44" rx="5" />
                <rect x="34" y="13" width="20" height="70" rx="6" />
                <rect x="54" y="4" width="22" height="88" rx="7" />
              </g>
            ))}
          </svg>
        </div>
        <div className="p-7 sm:p-9">
          <div role="status">
            <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight">
              <span
                className={
                  "size-3 shrink-0 rounded-full ring-4 " +
                  (isFetching
                    ? "bg-amber-500 ring-amber-100"
                    : isError
                      ? "bg-red-500 ring-red-100"
                      : "bg-emerald-500 ring-emerald-100")
                }
              />
              {title}
            </h1>
            <p className="mt-3 text-slate-600">{detail}</p>
          </div>
          <button
            className="mt-7 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 font-semibold text-white hover:bg-slate-700 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-blue-600 disabled:opacity-60"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6" />
            </svg>
            {isFetching ? "Checking…" : isError ? "Retry" : "Check again"}
          </button>
        </div>
      </section>
    </main>
  );
}
