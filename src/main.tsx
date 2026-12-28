import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import "./app/globals.css";

const root = document.getElementById("root");
if (!root) throw new Error("JAM application root is missing.");
const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/";
createRoot(root).render(<React.StrictMode><BrowserRouter basename={basename}><App /></BrowserRouter></React.StrictMode>);
