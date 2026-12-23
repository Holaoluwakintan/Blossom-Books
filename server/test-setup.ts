// Test-only environment. JWT_SECRET is required (>=32 chars) in every
// environment, so tests provide an obvious dummy — never a real secret.
process.env.JWT_SECRET ??= "test-only-jwt-secret-at-least-32-characters";
process.env.VITE_APP_ID ??= "test-app-id";
