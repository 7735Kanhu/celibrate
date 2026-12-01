import Link from "next/link";
import { Facebook, Instagram, Youtube, MapPin, Phone, Mail } from "lucide-react";
import VenuzaLogo from "@/components/ui/VenuzaLogo";

export default function Footer() {
  return (
    <footer className="bg-gray-50 border-t border-gray-200 pt-16 pb-8 md:pb-12">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 mb-16">
          
          <div className="lg:col-span-2">
            <Link href="/" className="inline-block mb-4">
              <VenuzaLogo showTagline />
            </Link>
            <div className="mb-5 max-w-[260px] rounded-2xl overflow-hidden border border-amber-200/70 shadow-sm bg-[#FDF9F0]">
              <img
                src="/images/venuza-logo-full.jpg"
                alt="Venuza — Discover. Celebrate. Cherish."
                className="w-full h-auto object-contain"
              />
            </div>
            <p className="text-gray-600 mb-6 max-w-sm">
              Discover. Celebrate. Cherish. Find beautiful venues for weddings, birthdays, anniversaries, corporate events and every special moment across India.
            </p>
            <div className="flex flex-col gap-3 text-sm text-gray-600">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-brand-500 shrink-0" />
                <span>Near KIIT Square, Bhubaneswar, Odisha 751005</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-brand-500 shrink-0" />
                <span>+91 98765 43210</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-brand-500 shrink-0" />
                <span>hello@venuza.com</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-gray-900 text-lg mb-5 relative inline-block after:content-[''] after:absolute after:-bottom-1.5 after:left-0 after:w-1/2 after:h-0.5 after:bg-brand-500">Explore</h3>
            <ul className="flex flex-col gap-3 text-gray-600">
              <li><Link href="/venues" className="hover:text-brand-500 transition-colors">All Venues</Link></li>
              <li><Link href="/venues?eventType=wedding" className="hover:text-brand-500 transition-colors">Wedding Venues</Link></li>
              <li><Link href="/venues?eventType=birthday" className="hover:text-brand-500 transition-colors">Birthday Venues</Link></li>
              <li><Link href="/venues?venueType=Hotel" className="hover:text-brand-500 transition-colors">Luxury Hotels</Link></li>
              <li><Link href="/venues?venueType=Kalyan+Mandap" className="hover:text-brand-500 transition-colors">Kalyan Mandaps</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-gray-900 text-lg mb-5 relative inline-block after:content-[''] after:absolute after:-bottom-1.5 after:left-0 after:w-1/2 after:h-0.5 after:bg-brand-500">Popular Cities</h3>
            <ul className="flex flex-col gap-3 text-gray-600">
              <li><Link href="/venues?city=bhubaneswar" className="hover:text-brand-500 transition-colors">Bhubaneswar</Link></li>
              <li><Link href="/venues?city=cuttack" className="hover:text-brand-500 transition-colors">Cuttack</Link></li>
              <li><Link href="/venues?city=puri" className="hover:text-brand-500 transition-colors">Puri</Link></li>
              <li><Link href="/venues?city=rourkela" className="hover:text-brand-500 transition-colors">Rourkela</Link></li>
              <li><Link href="/venues?city=kolkata" className="hover:text-brand-500 transition-colors">Kolkata</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-gray-900 text-lg mb-5 relative inline-block after:content-[''] after:absolute after:-bottom-1.5 after:left-0 after:w-1/2 after:h-0.5 after:bg-brand-500">Company</h3>
            <ul className="flex flex-col gap-3 text-gray-600">
              <li><Link href="/about" className="hover:text-brand-500 transition-colors">About Us</Link></li>
              <li><Link href="/contact" className="hover:text-brand-500 transition-colors">Contact</Link></li>
              <li><Link href="/faq" className="hover:text-brand-500 transition-colors">FAQ</Link></li>
              <li><Link href="/blog" className="hover:text-brand-500 transition-colors">Blog</Link></li>
              <li><Link href="/terms" className="hover:text-brand-500 transition-colors">Terms & Conditions</Link></li>
              <li><Link href="/privacy" className="hover:text-brand-500 transition-colors">Privacy Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-between pt-8 border-t border-gray-200">
          <p className="text-gray-500 text-sm mb-4 md:mb-0">
            © {new Date().getFullYear()} Venuza. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <a href="#" className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500 hover:text-brand-500 hover:border-brand-500 transition-all">
              <Facebook className="w-5 h-5" />
            </a>
            <a href="#" className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500 hover:text-brand-500 hover:border-brand-500 transition-all">
              <Instagram className="w-5 h-5" />
            </a>
            <a href="#" className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500 hover:text-brand-500 hover:border-brand-500 transition-all">
              <Youtube className="w-5 h-5" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
