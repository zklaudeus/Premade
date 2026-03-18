/**
 * Wrapper: compila TS, arranca emuladores y luego crea el usuario seed automáticamente.
 * Cross-platform (Windows + Unix).
 */
import { execSync, spawn } from "node:child_process";

const isWin = process.platform === "win32";

// 0. Build TypeScript before starting emulators
console.log("🔨 Compilando funciones...");
try {
  execSync("npx tsc", { stdio: "inherit", shell: true });
  console.log("✅ Funciones compiladas");
} catch {
  console.error("❌ Error compilando funciones");
  process.exit(1);
}

// 1. Spawn firebase emulators
const emulators = spawn(
  isWin ? "firebase.cmd" : "firebase",
  ["emulators:start", "--only", "auth,firestore,functions", "--import=./data", "--export-on-exit"],
  { stdio: "inherit", shell: true }
);

// 2. Wait for Auth Emulator, then seed
async function seedAfterReady() {
  const AUTH_URL = "http://127.0.0.1:9099";
  const maxRetries = 30;

  for (let i = 0; i < maxRetries; i++) {
    try {
      const res = await fetch(`${AUTH_URL}/`);
      if (res.ok) break;
    } catch {
      // not ready
    }
    if (i === maxRetries - 1) {
      console.error("⚠️  Auth Emulator no respondió, seed omitido");
      return;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }

  // Create user
  const res = await fetch(
    `${AUTH_URL}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "produccion@premad.cl",
        password: "Produccion2026",
        returnSecureToken: true,
      }),
    }
  );

  if (res.ok) {
    console.log("✅ Usuario seed creado: produccion@premad.cl / Produccion2026");
  } else {
    const body = await res.json();
    if (body?.error?.message === "EMAIL_EXISTS") {
      console.log("✅ Usuario seed ya existe: produccion@premad.cl");
    } else {
      console.error("⚠️  Error creando usuario seed:", body);
    }
  }
}

seedAfterReady();

emulators.on("close", (code) => process.exit(code ?? 0));
