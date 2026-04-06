import fs from "fs";

const FILE_PATH = "../memory/failures.json";

// 🛡️ Safe read
function readMemory() {
  try {
    const content = fs.readFileSync(FILE_PATH, "utf-8");

    if (!content || !content.trim()) {
      return [];
    }

    return JSON.parse(content);
  } catch (err) {
    console.log("⚠️ Memory read error, resetting...");
    return [];
  }
}

// 🔍 Find fix
export function findFix(error) {
  const data = readMemory();

  return data.find(item => {
    if (!item || !item.error) return false;

    return (
      error.toLowerCase().includes("click") &&
      item.error.toLowerCase().includes("click")
    );
  });
}

// 💾 Save fix
export function saveFailure(error, originalCode, fixedCode) {
  const data = readMemory();

  if (!error || !originalCode || !fixedCode) {
    console.log("⚠️ Skipping invalid memory entry");
    return;
  }

  data.push({
    error: String(error),
    originalCode,
    fixedCode,
    timestamp: new Date().toISOString()
  });

  fs.writeFileSync(FILE_PATH, JSON.stringify(data, null, 2));
}