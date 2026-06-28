"use client";

import Link from "next/link";

export default function Header() {
  return (
    <header className="bg-zinc-900 border-b border-zinc-800 p-4 sticky top-0 z-10">
      <nav className="flex space-x-6 max-w-6xl mx-auto items-center">
        <Link href="/home" className="text-zinc-200 hover:text-indigo-400 transition-colors text-lg font-medium">
          Home
        </Link>
        <Link href="/assistant" className="text-zinc-200 hover:text-indigo-400 transition-colors text-lg font-medium">
          Assistant
        </Link>
        <Link href="/profile" className="text-zinc-200 hover:text-indigo-400 transition-colors text-lg font-medium">
          Profile
        </Link>
      </nav>
    </header>
  );
}
