import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Status } from "./status";
import { Archive } from "./archive/Archive";
import "./style.css";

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
      <Routes>
        <Route path="/" element={<Archive />} />
        <Route path="/status" element={<Status />} />
        <Route path="*" element={<a href="/">Return to Lift Tracker</a>} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
