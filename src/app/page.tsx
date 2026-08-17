import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { freeGiftLearningUrl, publicAccountUrl } from "@/lib/app-origin";

export default async function Home() {
  const user = await getCurrentUser();
  redirect(user ? freeGiftLearningUrl() : publicAccountUrl({ mode: "register" }));
}
