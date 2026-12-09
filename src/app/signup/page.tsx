import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/current-user";

export const metadata = { title: "Sign up · To-do" };

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/lists");
  return <AuthForm mode="signup" next="/lists" />;
}
