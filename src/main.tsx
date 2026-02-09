import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initializeAdMob } from "./lib/admob";

// Helps verify the native app is running the latest bundled build.
// (This is injected at build time via Vite config.)
console.log("[Build]", { time: import.meta.env.VITE_BUILD_TIME });

// Initialize AdMob on native platforms
initializeAdMob();

createRoot(document.getElementById("root")!).render(<App />);
