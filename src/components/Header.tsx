"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Header() {
  const pathname = usePathname();
  
  // Hide the navigation tabs on the login (/) and welcome (/welcome) pages
  const hideNav = pathname === "/" || pathname === "/welcome";

  return (
    <header className={`bg-zinc-900/80 backdrop-blur-xl border-b-0 p-4 sticky top-0 z-10 transition-all duration-300 ${hideNav ? 'hidden' : ''}`}>
      {/* Subtle bottom gradient line */}
      <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-indigo-500/30 to-transparent" />

      {!hideNav && (
        <nav className="flex justify-between max-w-6xl mx-auto items-center">
          {/* Logo */}
          <Link href="/home" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center shadow-lg group-hover:shadow-indigo-500/20 transition-all group-hover:scale-105">
              <svg className="w-4 h-4 text-indigo-400 group-hover:text-indigo-300 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="font-bold text-lg text-gradient tracking-tight">Resolve</span>
          </Link>

          {/* Nav Links */}
          <div className="flex space-x-8 items-center">
            {[
              { path: '/home', label: 'Home' },
              { path: '/assistant', label: 'Assistant' },
              { path: '/profile', label: 'Profile' }
            ].map(link => (
              <Link 
                key={link.path}
                href={link.path} 
                className="relative py-1 group"
              >
                <span className={`text-sm font-medium transition-colors ${pathname === link.path ? 'text-indigo-400' : 'text-zinc-400 group-hover:text-indigo-300'}`}>
                  {link.label}
                </span>
                {pathname === link.path && (
                  <div className="absolute -bottom-1 left-0 w-full h-0.5 bg-indigo-400 rounded-full animate-fade-in" />
                )}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
