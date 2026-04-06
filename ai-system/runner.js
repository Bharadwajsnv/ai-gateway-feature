import { execSync } from "child_process";
import fs from "fs";
import dotenv from "dotenv";
import { chromium } from "@playwright/test";
import { aiGateway } from "./aiGateway.js";

dotenv.config({ path: "../.env" });

// 🔥 CONFIG
const MODE = "AI"; // "AI" | "RULE" | "MEMORY"
const TEST_FILE = "../tests/login.spec.js";
const MEMORY_FILE = "../memory/memory.json";

let aiUsed = false;
let retryCount = 0;

// 🔥 Run Playwright
function runTest() {
  try {
    const output = execSync(
      "cd .. && npx playwright test tests/login.spec.js",
      { encoding: "utf-8" },
    );
    console.log("📄 STDOUT:\n", output);
    return { success: true, output };
  } catch (err) {
    console.log("📄 STDOUT:\n", err.stdout);
    console.log("⚠️ STDERR:\n", err.stderr);
    return { success: false, output: err.stdout + err.stderr };
  }
}

// 🔥 Capture DOM
async function getDOM() {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.goto("http://localhost:3000", { timeout: 5000 });
  const dom = await page.content();

  await browser.close();
  return dom;
}

// ==============================
// 🤖 AI MODE
// ==============================
async function aiFix(error, code, dom) {
  aiUsed = true;

  const prompt = `
You are a Playwright expert.

Fix the failing test.

STRICT RULES:
- Return ONLY JavaScript code
- Do NOT use setContent
- Use existing DOM only

ERROR:
${error}

CODE:
${code}

DOM:
${dom}
`;

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-5-mini",
      input: prompt,
    }),
  });

  const data = await response.json();

  let aiText = "";
  for (const item of data.output || []) {
    if (item.type === "message") {
      for (const c of item.content || []) {
        if (c.type === "output_text") {
          aiText += c.text;
        }
      }
    }
  }

  if (!aiText.includes("test(")) return null;
  if (aiText.startsWith("{")) return null;

  return aiText.trim();
}

// ==============================
// 📏 RULE-BASED MODE
// ==============================
function ruleFix(code) {
  console.log("📏 Applying rule-based fix...");

  return code
    .replace(/#user-name/g, "#username")
    .replace(/waitForSelector\([^)]+\);/g, ""); // remove waits
}

// ==============================
// 🧠 MEMORY MODE
// ==============================
function loadMemory() {
  if (!fs.existsSync(MEMORY_FILE)) return {};
  return JSON.parse(fs.readFileSync(MEMORY_FILE));
}

function saveMemory(memory) {
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(memory, null, 2));
}

function memoryFix(code) {
  console.log("🧠 Applying memory-based fix...");

  const memory = loadMemory();

  let updatedCode = code;

  for (const wrong in memory) {
    const correct = memory[wrong];
    updatedCode = updatedCode.replaceAll(wrong, correct);
  }

  return updatedCode;
}

// Learn from AI fix
function learnMemory(oldCode, newCode) {
  const memory = loadMemory();

  // Simple pattern learning (basic version)
  if (oldCode.includes("#user-name") && newCode.includes("#username")) {
    memory["#user-name"] = "#username";
  }

  saveMemory(memory);
}

// ==============================
// 🔁 MAIN RUNNER
// ==============================
(async () => {
  console.log("🚀 PIPELINE MODE: RULE → MEMORY → AI");

  let result = runTest();

  if (result.success) {
    console.log("✅ PASS -- No fix needed");
    printSummary();
    return;
  }

  console.log("❌ Initial test failed");

  let code = fs.readFileSync(TEST_FILE, "utf-8");

  // ==============================
  // 📏 STEP 1: RULE FIX
  // ==============================
  console.log("\n📏 Trying RULE-BASED fix...");
  let fixedCode = ruleFix(code);
  fs.writeFileSync(TEST_FILE, fixedCode);

  retryCount++;
  result = runTest();

  if (result.success) {
    console.log("✅ PASS after RULE fix");
    printSummary();
    return;
  }

  // ==============================
  // 🧠 STEP 2: MEMORY FIX
  // ==============================
  console.log("\n🧠 Trying MEMORY-BASED fix...");
  code = fs.readFileSync(TEST_FILE, "utf-8");
  fixedCode = memoryFix(code);
  fs.writeFileSync(TEST_FILE, fixedCode);

  retryCount++;
  result = runTest();

  if (result.success) {
    console.log("✅ PASS after MEMORY fix");
    printSummary();
    return;
  }

  // ==============================
  // 🤖 STEP 3: AI FIX
  // ==============================
  console.log("\n🤖 Trying AI fix...");
  const dom = await getDOM();
  code = fs.readFileSync(TEST_FILE, "utf-8");

  fixedCode = await aiGateway({
    error: result.output,
    code,
    dom,
  });

  if (!fixedCode) {
    console.log("❌ AI failed to generate fix");
    printSummary();
    return;
  }

  fs.writeFileSync(TEST_FILE, fixedCode);

  // learn from AI
  learnMemory(code, fixedCode);

  retryCount++;
  result = runTest();

  if (result.success) {
    console.log("✅ PASS after AI fix");
  } else {
    console.log("❌ Still failing after AI");
  }

  printSummary();
})();

// 📊 Summary
function printSummary() {
  console.log(`
===== SUMMARY =====
Mode: ${MODE}
AI Used: ${aiUsed ? "YES 🤖" : "NO 🧪"}
Retries: ${retryCount}
==================
`);
}
