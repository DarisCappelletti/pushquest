import { join } from "node:path";
import { writeGallery } from "./gallery.js";

const out = process.argv[2] ?? join("docs", "previews");
console.log(`wrote ${writeGallery(out)} cards to ${out}`);
