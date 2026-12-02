export default function BlogLoading() {
  return (
    <div className="bg-gray-50 min-h-screen pt-12 pb-24 animate-pulse">
      <div className="container mx-auto px-4 max-w-6xl space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="h-12 bg-gray-200 rounded-xl w-80 mx-auto" />
          <div className="h-5 bg-gray-200 rounded w-96 mx-auto" />
        </div>
        <div className="h-80 bg-white rounded-3xl border border-gray-100" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl h-72 border border-gray-100" />
          ))}
        </div>
      </div>
    </div>
  );
}
