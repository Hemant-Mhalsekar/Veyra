/**
 * Neon's connection string says sslmode=require. The driver already checks the certificate fully in that case,
 * but warns that a later version will not. Asking for the full check by name keeps it that way and stops the warning.
 */
export function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL?.trim().replace(/([?&]sslmode=)(?:prefer|require|verify-ca)(?=&|$)/, "$1verify-full") || undefined;
}
