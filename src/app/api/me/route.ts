import { getDb } from "@/db";
import { readMe } from "@/db/customers";
import { currentCustomer, sessionToken } from "@/lib/session";

/** The signed-in customer's own details and orders. Pages stay the same for everyone and ask for this afterwards. */
export async function GET() {
  const headers = { "cache-control": "private, no-store" };
  if (!(await sessionToken())) return Response.json(null, { headers }); // outside the try, so Next can see that this is never prebuilt
  try {
    const who = await currentCustomer();
    return Response.json(who ? await readMe(await getDb(), who) : null, { headers });
  } catch (error) {
    console.error("Could not read the profile", error);
    return Response.json({ error: true }, { status: 500, headers });
  }
}
