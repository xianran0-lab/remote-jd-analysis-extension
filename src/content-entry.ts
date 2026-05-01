import { extractJDPage } from "./extract.js";

type G = typeof globalThis & {
  __jdExtractJDPage?: () => ReturnType<typeof extractJDPage>;
};

(globalThis as G).__jdExtractJDPage = () => extractJDPage();
