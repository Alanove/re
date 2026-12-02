import { redirect } from "next/navigation";

export default function SettingsPasswordPage() {
  redirect("/settings/profile#password");
}
