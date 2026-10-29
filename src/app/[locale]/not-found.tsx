import Link from "next/link";

export default function NotFound() {
  return (
    <section className="py-20">
      <h1 className="text-2xl font-semibold">
        404 · Страница не найдена · העמוד לא נמצא
      </h1>
      <div className="mt-6 flex gap-6">
        <Link href="/ru" className="underline">
          В каталог
        </Link>
        <Link href="/he" className="underline">
          לקטלוג
        </Link>
      </div>
    </section>
  );
}
