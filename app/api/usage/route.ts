import { ACCESS_REQUIRED } from "@/lib/access";
import { poolSizes } from "@/lib/pool";
import { usageToday } from "@/lib/usage";

export async function GET() {
  return Response.json({ ...(await usageToday()), pool: poolSizes(), accessRequired: ACCESS_REQUIRED });
}
