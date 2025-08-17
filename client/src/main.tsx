import React from "react";
import { createRoot } from "react-dom/client";
import { registerServiceWorker } from "./lib/pwa";
import App from "./App";
import "./index.css";

// Register service worker for PWA
registerServiceWorker();

createRoot(document.getElementById("root")!).render(<App />);