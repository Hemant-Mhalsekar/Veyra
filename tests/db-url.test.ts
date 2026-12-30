import { afterEach, describe, expect, it, vi } from "vitest";
import { databaseUrl } from "@/db/url";

afterEach(() => vi.unstubAllEnvs());
describe("database address", () => {
  it("asks for the full certificate check and changes nothing else", () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p%40require@host-pooler.neon.tech/db?sslmode=require&channel_binding=require ");
    expect(databaseUrl()).toBe("postgresql://u:p%40require@host-pooler.neon.tech/db?sslmode=verify-full&channel_binding=require");
  });
  it("leaves local addresses alone and treats empty as missing", () => {
    vi.stubEnv("DATABASE_URL", "postgres://u:p@localhost/db?sslmode=disable");
    expect(databaseUrl()).toContain("sslmode=disable");
    vi.stubEnv("DATABASE_URL", " ");
    expect(databaseUrl()).toBeUndefined();
  });
});
