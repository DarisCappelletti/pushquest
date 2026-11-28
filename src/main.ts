import { run } from "./index.js";

run(process.env).catch((err) => {
  console.error(err);
  process.exit(1);
});
