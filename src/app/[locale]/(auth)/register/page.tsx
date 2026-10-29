import { AuthPage } from "@/features/auth/page";

export default function Page(props: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  return <AuthPage mode="register" {...props} />;
}
