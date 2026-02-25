import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Ensure font is loaded before rendering
if (document.fonts) {
  document.fonts.ready.then(() => {
    createRoot(document.getElementById("root")!).render(<App />);
  });
} else {
  // Fallback for browsers without Font Loading API
  createRoot(document.getElementById("root")!).render(<App />);
}
