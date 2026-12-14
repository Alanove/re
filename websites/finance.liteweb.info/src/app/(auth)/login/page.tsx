import Link from "next/link";
import { SignInForm } from "@/components/auth-forms";

export default function LoginPage() {
  return (
    <div className="ff-screen">
      <SignInForm />
      <p className="ff-muted" style={{ textAlign: "center" }}>
        New family? <Link href="/signup">Create one</Link>
      </p>
    </div>
  );
}
