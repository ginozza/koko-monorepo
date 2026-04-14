import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { setupGlobalClientErrorTelemetry } from "@/lib/clientTelemetry";

setupGlobalClientErrorTelemetry();

createRoot(document.getElementById("root")!).render(<App />);
