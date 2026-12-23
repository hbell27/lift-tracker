import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Routes, Route, useLocation } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Status } from "./status";
import { Archive } from "./archive/Archive";
import { Barbell } from "./archive/Barbell";
import { Splits } from "./splits/Splits";
import "./style.css";

function Home() {
  const { search } = useLocation();
  if (new URLSearchParams(search).has("exercise"))
    return <Navigate replace to={{ pathname: "/exercises", search }} />;
  return <Splits />;
}

// A browser offline event says nothing about the loopback API.
const client = new QueryClient({
  defaultOptions: {
    queries: { networkMode: "always" },
    mutations: { networkMode: "always" },
  },
});
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between flex-wrap gap-4 px-5 py-5 sm:px-9">
          <a href="/" className="flex items-center gap-3 text-xl font-extrabold tracking-tight">
            <span className="grid size-10 place-items-center rounded-xl bg-blue-700 text-white">
              <Barbell width={32} />
            </span>
            Lift Tracker
          </a>
          <nav className="flex gap-4 text-sm font-semibold text-blue-800">
            <a href="/">Current split</a>
            <a href="/exercises">Exercises</a>
          </nav>
          <a className="text-sm font-medium text-slate-600 hover:underline" href="/status">
            System status ↗
          </a>
        </div>
      </header>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/exercises" element={<Archive />} />
        <Route path="/status" element={<Status />} />
        <Route path="*" element={<a href="/">Return to Lift Tracker</a>} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
