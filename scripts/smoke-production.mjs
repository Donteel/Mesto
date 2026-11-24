import { productionSmoke } from "./production-smoke.ts";

for (const { path, status } of await productionSmoke())
  console.log(`${status} ${path}`);
