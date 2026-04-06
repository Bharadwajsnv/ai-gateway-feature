import fs from 'fs';

export async function aiGateway({ error, code, dom }) {
  console.log("\n================ AI GATEWAY START ================\n");

  const startTime = Date.now();

  // ==========================
  // 🔐 STEP 0: MASK SENSITIVE DATA
  // ==========================
  console.log("🔐 [STEP 0] Checking & masking sensitive data...");

  const safeError = maskSensitiveData(error);
  const safeCode = maskSensitiveData(code);
  const safeDom = maskSensitiveData(dom);

  console.log("✅ Sensitive data masking complete");

  // ==========================
  // 🧠 STEP 1: PROMPT BUILD
  // ==========================
  console.log("\n🧠 [STEP 1] Building prompt...");
  const prompt = buildPrompt(safeError, safeCode, safeDom);
  console.log("✅ Prompt built");

  // ==========================
  // 📤 STEP 2: SEND REQUEST
  // ==========================
  console.log("\n📤 [STEP 2] Sending request to AI...");
  const apiStart = Date.now();

  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'gpt-5-mini',
      input: prompt
    })
  });

  const data = await response.json();

  console.log(`✅ Response received (${Date.now() - apiStart} ms)`);

  // ==========================
  // 📥 STEP 3: EXTRACT TEXT
  // ==========================
  console.log("\n📥 [STEP 3] Extracting AI response...");
  const raw = extractText(data);
  console.log("🧠 RAW OUTPUT:\n", raw.substring(0, 300), "...");

  // ==========================
  // 🧹 STEP 4: SANITIZE
  // ==========================
  console.log("\n🧹 [STEP 4] Sanitizing output...");
  const clean = sanitize(raw);
  console.log("✅ Sanitized output");

  // ==========================
  // ✅ STEP 5: VALIDATE
  // ==========================
  console.log("\n✅ [STEP 5] Validating output...");
  const isValid = validate(clean);

  if (!isValid) {
    console.log("❌ Validation FAILED — rejecting AI output");
    console.log("\n================ AI GATEWAY END ================\n");
    return null;
  }

  console.log("✅ Validation PASSED");

  // ==========================
  // 🧾 STEP 6: LOGGING
  // ==========================
  console.log("\n🧾 [STEP 6] Logging interaction...");
  logInteraction(prompt, raw, clean);

  console.log("✅ Logged to ai-log.json");

  console.log(`\n⏱️ Total Gateway Time: ${Date.now() - startTime} ms`);
  console.log("\n================ AI GATEWAY END ================\n");

  return clean;
}

// ==========================
// 🔐 SENSITIVE DATA MASKING
// ==========================
function maskSensitiveData(text) {
  if (!text) return text;

  let masked = text;

  // emails
  masked = masked.replace(
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
    '[EMAIL]'
  );

  // passwords
  masked = masked.replace(
    /password\s*[:=]\s*['"].*?['"]/gi,
    'password="[MASKED]"'
  );

  // API keys
  masked = masked.replace(/sk-[a-zA-Z0-9]+/g, '[API_KEY]');

  // tokens
  masked = masked.replace(
    /token\s*[:=]\s*['"].*?['"]/gi,
    'token="[MASKED]"'
  );

  // phone numbers
  masked = masked.replace(/\b\d{10}\b/g, '[PHONE]');

  return masked;
}

// ==========================
// 🧠 PROMPT BUILDER
// ==========================
function buildPrompt(error, code, dom) {
  return `
You are a Playwright expert.

STRICT RULES:
- Return ONLY JavaScript
- No explanation
- No JSON
- No markdown
- Do NOT use page.setContent
- Must use page.goto

Fix the test.

ERROR:
${error}

CODE:
${code}

DOM:
${dom}
`;
}

// ==========================
// ✂️ EXTRACT TEXT
// ==========================
function extractText(data) {
  let text = '';

  for (const item of data.output || []) {
    if (item.type === 'message') {
      for (const c of item.content || []) {
        if (c.type === 'output_text') {
          text += c.text;
        }
      }
    }
  }

  return text.trim();
}

// ==========================
// 🧹 SANITIZER
// ==========================
function sanitize(text) {
  text = text.replace(/```[\s\S]*?```/g, (match) =>
    match.replace(/```/g, '')
  );

  if (text.startsWith('{')) return '';

  return text.trim();
}

// ==========================
// ✅ VALIDATOR
// ==========================
function validate(code) {
  if (!code) return false;

  if (!code.includes('test(')) return false;

  if (code.includes('setContent')) return false;

  return true;
}

// ==========================
// 🧾 LOGGER
// ==========================
function logInteraction(prompt, raw, clean) {
  const log = {
    time: new Date().toISOString(),
    promptLength: prompt.length,
    rawLength: raw.length,
    cleanLength: clean.length,
    rawPreview: raw.substring(0, 200),
    cleanPreview: clean.substring(0, 200)
  };

  fs.appendFileSync('ai-log.json', JSON.stringify(log, null, 2) + '\n');
}