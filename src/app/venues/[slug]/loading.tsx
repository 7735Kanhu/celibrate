export default function VenueDetailLoading() {
  return (
    <div className="bg-gray-50 min-h-screen pb-24 animate-pulse">
      <div className="bg-white border-b border-gray-200 h-14" />
      <div className="container mx-auto px-4 py-8 space-y-8">
        <div className="h-[360px] md:h-[460px] bg-gray-200 rounded-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-3xl p-6 space-y-4 border border-gray-100">
              <div className="h-8 bg-gray-200 rounded w-2/3" />
              <div className="h-4 bg-gray-100 rounded w-1/2" />
              <div className="h-24 bg-gray-100 rounded-xl w-full" />
            </div>
            <div className="bg-white rounded-3xl p-6 h-48 border border-gray-100" />
          </div>
          <div className="bg-white rounded-3xl p-6 h-80 border border-gray-100" />
        </div>
      </div>
    </div>
  );
}
