import { findRoot } from "../load.ts";
import { pickServer } from "./server.ts";

const PORT = 8790;

pickServer(findRoot(process.cwd())).listen(PORT, "127.0.0.1", () => {
  console.log(`Pick the year's lines at http://localhost:${PORT}`);
});
