import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="auth-shell relative mx-auto my-10 w-full max-w-md overflow-hidden rounded-[1.75rem] border border-border bg-surface p-7 pt-10 before:absolute before:inset-x-0 before:top-0 before:h-1.5 before:bg-[linear-gradient(90deg,#235c48_0%,#aac6b5_55%,#e8b08c_100%)] sm:my-16 sm:p-10">
      {children}
    </div>
  );
}
