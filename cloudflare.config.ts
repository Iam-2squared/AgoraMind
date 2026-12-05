import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/worker.mjs" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "agoramind",
    entrypoint,
    compatibilityDate: "2026-12-05",
    compatibilityFlags: ["nodejs_compat"],
    env: {
      DB: bindings.d1({ name: "agoramind" }),
      BROWSER: bindings.browser(),
      OPENAI_API_KEY: bindings.secret(),
      APP_TOKEN: bindings.secret(),
      LOGIN_CODE: bindings.secret(),
      OPENAI_MODEL: bindings.text("gpt-6-luna"),
      LIVE_ACCESS_ENABLED: bindings.text("true"),
    },
  },
});
