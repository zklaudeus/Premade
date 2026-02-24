/**
 * Seed script: crea el usuario de prueba en el Auth Emulator.
 * Se ejecuta automáticamente al iniciar `pnpm dev`.
 *
 * Reintenta hasta que el emulador esté listo (máx 30 s).
 */
const AUTH_URL = "http://127.0.0.1:9099";
const EMAIL = "produccion@premad.cl";
const PASSWORD = "Produccion2026";

async function waitForEmulator(maxRetries = 30) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const res = await fetch(`${AUTH_URL}/`);
      if (res.ok) return true;
    } catch {
      // not ready yet
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

async function seedUser() {
  const ready = await waitForEmulator();
  if (!ready) {
    console.error("❌ Auth Emulator no respondió después de 30 s");
    process.exit(1);
  }

  // Check if user already exists
  const _listRes = await fetch(
    `${AUTH_URL}/identitytoolkit.googleapis.com/v1/projects/premad-e743b/accounts:lookup`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: [EMAIL] }),
    }
  );

  // If lookup fails or user not found, create it
  const signUpUrl = `${AUTH_URL}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`;
  const res = await fetch(signUpUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: EMAIL,
      password: PASSWORD,
      returnSecureToken: true,
    }),
  });

  if (res.ok) {
    console.log(`✅ Usuario seed creado: ${EMAIL}`);
  } else {
    const body = await res.json();
    if (body?.error?.message === "EMAIL_EXISTS") {
      console.log(`✅ Usuario ya existe: ${EMAIL}`);
    } else {
      console.error("❌ Error creando usuario:", body);
    }
  }
}

seedUser();
