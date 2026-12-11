import { mount } from "svelte";
import App from "./App.svelte";
import "@/assets/theme.css";
import "@/assets/base.css";

mount(App, { target: document.getElementById("app")! });
