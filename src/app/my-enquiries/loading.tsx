export default function MyEnquiriesLoading() {
  return (
    <div className="min-h-screen bg-gray-50 py-10 animate-pulse">
      <div className="container mx-auto px-4 max-w-5xl space-y-6">
        <div className="h-8 bg-gray-200 rounded-lg w-56" />
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-36 bg-white rounded-2xl border border-gray-100" />
        ))}
      </div>
    </div>
  );
}
