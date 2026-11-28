"use strict";

// src/index.ts
async function run(_env) {
}

// src/main.ts
run(process.env).catch((err) => {
  console.error(err);
  process.exit(1);
});
