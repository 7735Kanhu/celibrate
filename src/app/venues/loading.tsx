export default function VenuesLoading() {
  return (
    <div className="bg-gray-50 min-h-screen pt-8 pb-20 animate-pulse">
      <div className="container mx-auto px-4">
        <div className="mb-8 space-y-3">
          <div className="h-4 bg-gray-200 rounded w-40" />
          <div className="h-9 bg-gray-200 rounded-xl w-72" />
          <div className="h-4 bg-gray-200 rounded w-32" />
        </div>
        <div className="flex flex-col lg:flex-row gap-8">
          <div className="hidden lg:block w-1/4">
            <div className="h-[520px] bg-white rounded-2xl border border-gray-200" />
          </div>
          <div className="w-full lg:w-3/4 space-y-6">
            <div className="h-16 bg-white rounded-xl border border-gray-200" />
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                  <div className="aspect-[4/3] bg-gray-200" />
                  <div className="p-4 space-y-3">
                    <div className="h-5 bg-gray-200 rounded w-3/4" />
                    <div className="h-4 bg-gray-100 rounded w-1/2" />
                    <div className="h-4 bg-gray-100 rounded w-2/3" />
                    <div className="h-8 bg-gray-100 rounded w-full mt-2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
