import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "agoramind",
    entrypoint: "./src/worker.mjs",
    compatibilityDate: "2026-12-05",
    compatibilityFlags: ["nodejs_compat"],
    env: {
      DB: bindings.d1({ name: "agoramind" }),
      BROWSER: bindings.browser(),
      OPENAI_API_KEY: bindings.secret(),
      APP_TOKEN: bindings.secret(),
      OPENAI_MODEL: bindings.text("gpt-5.6-luna"),
      LIVE_ACCESS_ENABLED: bindings.text("false"),
    },
  },
});
