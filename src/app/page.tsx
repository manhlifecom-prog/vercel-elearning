import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { membershipUrl, publicAccountUrl } from "@/lib/app-origin";

export default async function Home() {
  const user = await getCurrentUser();
  redirect(user ? membershipUrl("/courses") : publicAccountUrl({ mode: "register" }));
}
