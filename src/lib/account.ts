/** Used by the page for quick answers and by the server for the real check. */
export const MIN_PASSWORD = 8, MAX_PASSWORD = 200;
const EASY = ["password", "passw0rd", "12345678", "123456789", "1234567890", "qwertyui", "qwerty123", "11111111", "00000000", "iloveyou", "abcd1234", "abc12345", "welcome1", "veyraveyra"];

/** Length matters most, so there are no rules about symbols. Only the passwords everyone tries first are refused. */
export function passwordProblem(password: string, email = ""): "short" | "common" | null {
  if (password.length < MIN_PASSWORD) return "short";
  const p = password.toLowerCase();
  if (password.length > MAX_PASSWORD || new Set(p).size < 3 || p === email.trim().toLowerCase() || EASY.some((e) => p === e || (p.startsWith(e) && p.length <= e.length + 2))) return "common";
  return null;
}
