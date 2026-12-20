import { LostPage, lostLocale } from "@/features/lost/page";

export default async function NotFound() {
  return <LostPage locale={await lostLocale()} />;
}
