export default function CitiesLoading() {
  return (
    <div className="bg-gray-50 min-h-screen py-16 animate-pulse">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="text-center mb-16 space-y-4">
          <div className="h-12 bg-gray-200 rounded-xl w-80 mx-auto" />
          <div className="h-5 bg-gray-200 rounded w-72 mx-auto" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex flex-col items-center space-y-3">
              <div className="aspect-square rounded-full bg-gray-200 w-full max-w-[210px]" />
              <div className="h-5 bg-gray-200 rounded w-24" />
              <div className="h-4 bg-gray-100 rounded w-16" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
