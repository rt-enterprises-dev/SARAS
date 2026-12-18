import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { installRuntimeShims } from "@/shims/api";
import { syncPublicStore } from "@/lib/admin-store";
import { imageSrc } from "@/lib/site";
import App from "./App";

installRuntimeShims();
syncPublicStore();

const faviconHref = imageSrc("/favicon.svg");
if (faviconHref && typeof document !== "undefined") {
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]').forEach((el) => {
    el.href = faviconHref;
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
