export default function PageLoading() {
  return (
    <div role="status" aria-busy="true" className="py-20">
      <p>Загружаем… / טוענים…</p>
      <div className="mt-6 h-28 animate-pulse rounded-2xl bg-border" />
    </div>
  );
}
