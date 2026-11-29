import { redirect } from "next/navigation";

export default function SavingsPage() {
  redirect("/money?tab=savings");
}
