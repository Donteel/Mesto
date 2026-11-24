import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="auth-shell auth-panel relative mx-auto w-full max-w-md border border-border bg-surface">
      {children}
    </div>
  );
}
