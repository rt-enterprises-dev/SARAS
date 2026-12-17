import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { installRuntimeShims } from "@/shims/api";
import { syncPublicStore } from "@/lib/admin-store";
import App from "./App";

installRuntimeShims();
syncPublicStore();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
