"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();

  // Redirect to welcome/onboarding if already logged in
  useEffect(() => {
    if (user) {
      router.push("/welcome");
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-950 relative overflow-hidden">
      {/* Animated gradient top bar */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500 animate-gradient" />

      {/* Background glowing effects */}
      <div className="absolute top-1/4 left-1/4 w-[30rem] h-[30rem] bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none animate-float delay-100"></div>
      <div className="absolute bottom-1/4 right-1/4 w-[30rem] h-[30rem] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none animate-float delay-400"></div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[40rem] h-[40rem] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none animate-float delay-700"></div>

      {/* Subtle grid pattern overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)] pointer-events-none" />

      <div className="z-10 w-full max-w-md p-8 animate-scale-in">
        <div className="flex flex-col items-center mb-10">
          <div className="relative w-20 h-20 mb-8 animate-float">
            <div className="absolute inset-0 bg-indigo-500/20 rounded-2xl blur-xl animate-glow-pulse" />
            <div className="relative w-full h-full rounded-2xl glass flex items-center justify-center shadow-2xl border border-indigo-500/30">
              <svg
                className="w-10 h-10 text-indigo-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 10V3L4 14h7v7l9-11h-7z"
                />
              </svg>
            </div>
          </div>
          
          <h1 className="text-5xl font-bold mb-3 tracking-tight text-gradient">
            Resolve
          </h1>
          <p className="text-zinc-400 text-center text-lg animate-fade-in-up delay-200">
            Your elite AI Chief of Staff.<br/>Focus on what matters.
          </p>
        </div>

        <div className="glass rounded-3xl p-8 shadow-2xl shadow-indigo-900/10 animate-fade-in-up delay-300">
          <button
            onClick={signInWithGoogle}
            className="w-full group flex items-center justify-center gap-3 bg-white text-zinc-900 font-semibold py-4 px-4 rounded-xl hover:bg-zinc-50 transition-all duration-300 hover:shadow-xl hover:shadow-indigo-500/20 hover:scale-[1.02] active:scale-[0.98]"
          >
            <svg className="w-5 h-5 group-hover:animate-bounce" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            Continue with Google
          </button>

          <p className="mt-8 text-center text-xs text-zinc-500 leading-relaxed">
            By continuing, you agree to Resolve&apos;s <br/>
            <span className="text-indigo-400 hover:text-indigo-300 cursor-pointer transition-colors">Terms of Service</span> and <span className="text-indigo-400 hover:text-indigo-300 cursor-pointer transition-colors">Privacy Policy</span>.
          </p>
        </div>
      </div>
      
      <div className="absolute bottom-6 w-full text-center z-10 animate-fade-in-up delay-700">
        <p className="text-xs text-zinc-600 font-medium tracking-wide uppercase">
          Powered by Gemini AI
        </p>
      </div>
    </div>
  );
}
