"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";

export default function AuthPage() {
  const { user, isLoading, signInWithGoogle } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace("/");
    }
  }, [isLoading, user, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f9f5f2] px-4 py-12 text-[#1a1a1a]">
      <main className="w-full max-w-md rounded-[6px] border-2 border-[#1a1a1a] bg-[#f8c1ba] p-6 sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-block rounded-full border border-[#1a1a1a] bg-[#f9f5f2] px-3 py-1 font-mono text-xs font-semibold tracking-wider text-[#1a1a1a]">
            LOGIN
          </span>
          <Link
            href="/"
            className="rounded-full border border-[#1a1a1a] bg-[#f9f5f2] px-3 py-1 font-mono text-xs font-semibold text-[#1a1a1a] transition-colors hover:bg-[#f9cc73]"
          >
            돌아가기
          </Link>
        </div>

        <h1 className="mt-5 text-3xl font-black tracking-tight text-[#1a1a1a] sm:text-4xl">
          오늘 뭐 먹지?
        </h1>
        <p className="mt-2 text-sm font-medium text-[#1a1a1a]/85">
          Google 계정으로 간편하게 시작해 보세요.
        </p>

        <div className="mt-6 rounded-[6px] border-2 border-[#1a1a1a] bg-[#f9f5f2] p-5">
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            disabled={isLoading}
            className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-full border-2 border-[#1a1a1a] bg-[#f9cc73] px-5 py-3 text-base font-extrabold text-[#000000] transition-transform active:scale-[0.98] disabled:opacity-50"
          >
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
            >
              <path
                d="M21.805 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.045-4.4 3.045-7.45Z"
                fill="#1a1a1a"
              />
              <path
                d="M12 22c2.76 0 5.08-.91 6.77-2.47l-3.3-2.56c-.92.62-2.1.98-3.47.98-2.66 0-4.92-1.8-5.73-4.22H2.86v2.64A10.22 10.22 0 0 0 12 22Z"
                fill="#1a1a1a"
              />
              <path
                d="M6.27 13.73A6.13 6.13 0 0 1 5.95 12c0-.6.11-1.18.32-1.73V7.63H2.86A10.22 10.22 0 0 0 1.78 12c0 1.65.4 3.21 1.08 4.37l3.41-2.64Z"
                fill="#1a1a1a"
              />
              <path
                d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 3 14.76 2 12 2A10.22 10.22 0 0 0 2.86 7.63l3.41 2.64C7.08 7.85 9.34 6.05 12 6.05Z"
                fill="#1a1a1a"
              />
            </svg>
            Google로 계속하기
          </button>
        </div>
      </main>
    </div>
  );
}
