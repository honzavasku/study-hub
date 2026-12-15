import { poolSizes } from "@/lib/pool";
import { usageToday } from "@/lib/usage";

export async function GET() {
  return Response.json({ ...(await usageToday()), pool: poolSizes() });
}
