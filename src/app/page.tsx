import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getMaskedDeckState } from "@/lib/deck";
import { PracticeDashboard } from "@/components/PracticeDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const initialState = await getMaskedDeckState(user.id);
  return <PracticeDashboard initialState={initialState} />;
}
