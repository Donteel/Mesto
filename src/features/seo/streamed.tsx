import { Suspense, type ReactNode } from "react";

/**
 * A slow section: visitors get it streamed after the rest of the page. In the
 * raw HTML such a section sits in a hidden block at the end until JavaScript
 * moves it, and most AI robots run no JavaScript. With `whole` (the reader is a
 * robot, see isCrawler) the page waits and sends the same content in its place.
 */
export function Streamed({
  whole,
  fallback = null,
  children,
}: {
  whole: boolean;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  if (whole) return children;
  return <Suspense fallback={fallback}>{children}</Suspense>;
}
