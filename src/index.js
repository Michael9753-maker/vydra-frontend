import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { Toaster } from "react-hot-toast";

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
    <Toaster
      position="top-right"
      toastOptions={{
        success: {
          style: {
            background: "#10b981",
            color: "#fff",
            fontWeight: "bold",
            borderRadius: "8px",
          },
        },
        error: {
          style: {
            background: "#ef4444",
            color: "#fff",
            fontWeight: "bold",
            borderRadius: "8px",
          },
        },
      }}
    />
  </React.StrictMode>
);