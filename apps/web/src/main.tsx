
import { createRoot } from "react-dom/client";
import { loader } from "@monaco-editor/react";
import App from "./App.tsx";
import "./index.css";
import "katex/dist/katex.min.css";
import { setupGlobalClientErrorTelemetry } from "@/lib/clientTelemetry";
import { setupSoundSystem } from "@/lib/sound";

declare global {
  interface Window {
    MonacoEnvironment?: {
      getWorkerUrl?: (moduleId: string, label: string) => string;
    };
  }
}

// Ensure Monaco Web Workers load reliably from absolute root paths
// even on deeply nested client-side routes (/courses/:courseId/workspace)
window.MonacoEnvironment = {
  getWorkerUrl: function (_moduleId: string, label: string) {
    if (label === "json") return "/vs/assets/json.worker-DKiEKt88.js";
    if (label === "css" || label === "scss" || label === "less") return "/vs/assets/css.worker-HnVq6Ewq.js";
    if (label === "html" || label === "handlebars" || label === "razor") return "/vs/assets/html.worker-B51mlPHg.js";
    if (label === "typescript" || label === "javascript") return "/vs/assets/ts.worker-CMbG-7ft.js";
    return "/vs/assets/editor.worker-Be8ye1pW.js";
  },
};

loader.config({ paths: { vs: "/vs" } });

setupGlobalClientErrorTelemetry();
setupSoundSystem();

// Catch dynamic import failures (e.g., stale index.html referencing old chunk hashes)
window.addEventListener("error", (event) => {
  const message = event.message || "";
  if (message.includes("Failed to fetch dynamically imported module") || message.includes("Importing a module script failed")) {
    event.preventDefault();
    const root = document.getElementById("root");
    if (root) {
      root.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;font-family:system-ui,sans-serif;padding:2rem;text-align:center">
          <p style="font-size:1.25rem;font-weight:600;margin-bottom:0.5rem">Nueva version disponible</p>
          <p style="color:#888;margin-bottom:1.5rem;max-width:400px">La aplicacion se actualizo. Refresca la pagina para ver los cambios.</p>
          <button onclick="location.reload()" style="background:#7c3aed;color:#fff;border:none;padding:0.75rem 1.5rem;border-radius:0.75rem;font-size:0.95rem;cursor:pointer;font-weight:500">Recargar ahora</button>
        </div>`;
    }
  }
});

createRoot(document.getElementById("root")!).render(<App />);

