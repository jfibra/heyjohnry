import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/studio/auth";

/** /studio/developer has no screen of its own. */
export default async function DeveloperIndexPage() {
  await requireAdmin();
  redirect("/studio/developer/tools");
}
