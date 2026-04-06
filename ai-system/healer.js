import fs from "fs";
import { askLLM } from "./aiGateway.js";

function getCurrentTestCode() {
  return fs.readFileSync("../tests/login.spec.js", "utf-8");
}

export async function healTest(error) {
  const code = getCurrentTestCode();
  return await askLLM(error, code);
}