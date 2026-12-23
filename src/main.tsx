import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { loadCatalogue } from "@/lib/api";
import { SERVER_MODE } from "@/lib/runtime";
import { imageSrc } from "@/lib/site";
import App from "./App";

const faviconHref = imageSrc("/favicon.svg");
if (faviconHref) {
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]').forEach((el) => {
    el.href = faviconHref;
  });
}

// A picture that fails to load leaves its background instead of a broken-image icon.
window.addEventListener(
  "error",
  (event) => {
    if (event.target instanceof HTMLImageElement && /^\/(images|media)\//.test(event.target.getAttribute("src") ?? "")) event.target.style.visibility = "hidden";
  },
  true,
);

const container = document.getElementById("root") as HTMLElement;
const show = () =>
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

/** Keeps the short summary the server wrote and offers another try, instead of an empty page. */
function explainFailure() {
  const box = document.createElement("div");
  box.setAttribute("role", "alert");
  box.className = "container py-16 text-center";
  box.innerHTML = '<p class="text-[15px] text-[#424245]">SARAS could not load right now. Please check your connection and try again.</p>';
  const button = document.createElement("button");
  button.className = "btn btn-primary mt-4";
  button.textContent = "Try again";
  button.onclick = () => window.location.reload();
  box.append(button);
  container.append(box);
}

if (!SERVER_MODE) {
  show();
  // If this browser already used the preview admin, show its changes on the public pages too.
  void import("@/preview/server").then(({ previewWasUsed }) => {
    if (previewWasUsed()) return loadCatalogue();
  }).catch(() => undefined);
} else if (window.location.pathname.startsWith("/admin")) {
  show();
} else {
  loadCatalogue().then(show, explainFailure);
}
