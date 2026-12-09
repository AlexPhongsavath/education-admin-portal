import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/600.css";
import "@fontsource/noto-sans/700.css";
import "@fontsource/noto-sans-lao/400.css";
import "@fontsource/noto-sans-lao/600.css";
import "@fontsource/noto-serif/700.css";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/portal.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { getLocale } from "./i18n";

// The portal has one fixed look (navy), so it never gets mistaken for a school's site.
const root = document.documentElement;
root.lang = getLocale();
for (const [k, v] of Object.entries({ "--brand-l": "#1f3a68", "--brand-l-hover": "#1a3159", "--brand-l-soft": "#e9edf3", "--brand-l-on": "#ffffff", "--brand-deep": "#142640" })) root.style.setProperty(k, v);
const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 } } });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
