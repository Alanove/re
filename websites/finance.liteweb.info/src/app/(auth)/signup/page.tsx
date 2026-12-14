import Link from "next/link";
import { SignUpForm } from "@/components/auth-forms";

export default function SignupPage() {
  return (
    <div className="ff-screen">
      <SignUpForm />
      <p className="ff-muted" style={{ textAlign: "center" }}>
        Already registered? <Link href="/login">Sign in</Link>
      </p>
    </div>
  );
}
