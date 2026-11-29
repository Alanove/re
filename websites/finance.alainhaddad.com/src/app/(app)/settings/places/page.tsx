import { redirect } from "next/navigation";

export default function SettingsPlacesPage() {
  redirect("/money?tab=accounts");
}
