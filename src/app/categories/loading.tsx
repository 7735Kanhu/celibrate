export default function CategoriesLoading() {
  return (
    <div className="bg-gray-50 min-h-screen py-16 animate-pulse">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="text-center mb-16 space-y-4">
          <div className="h-12 bg-gray-200 rounded-xl w-80 mx-auto" />
          <div className="h-5 bg-gray-200 rounded w-96 mx-auto" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="rounded-2xl aspect-[4/5] bg-gray-200" />
          ))}
        </div>
      </div>
    </div>
  );
}
