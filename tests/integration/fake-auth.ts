// Test-only replacement for src/lib/auth.ts: the signed-in user is chosen by the test.
type TestUser = { id: string; role: string };
const holder = globalThis as typeof globalThis & { __testUser?: TestUser };

export async function getCurrentUser() {
  return holder.__testUser ?? null;
}

export async function requireUser() {
  if (!holder.__testUser) {
    throw new Error("Unauthenticated");
  }
  return holder.__testUser;
}

export async function requirePageUser() {
  return requireUser();
}
