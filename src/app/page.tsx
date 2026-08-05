import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { publicAccountUrl } from "@/lib/app-origin";
import { defaultLearningUrl } from "@/lib/learning-routing";

export default async function Home() {
  const user = await getCurrentUser();
  redirect(user ? defaultLearningUrl() : publicAccountUrl({ mode: "register" }));
}
