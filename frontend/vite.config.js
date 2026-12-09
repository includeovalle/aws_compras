import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        index: "/index.html",
        registrar: "/registrar-productos/index.html",
        analizar: "/analizar/index.html",
        equipos: "/equipos/index.html",
        login: "/login/index.html",
      },
    },
  },
});
