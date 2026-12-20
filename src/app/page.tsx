import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getMaskedDeckState } from "@/lib/deck";
import { getDemoDeckState } from "@/lib/demo";
import { PracticeDashboard } from "@/components/PracticeDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const initialState = user.isDemo
    ? await getDemoDeckState()
    : await getMaskedDeckState(user.id);

  return <PracticeDashboard initialState={initialState} isDemo={Boolean(user.isDemo)} />;
}
