"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });
    const result = await response.json().catch(() => ({}));
    setLoading(false);
    if (!response.ok) {
      setError(result.error || "Could not sign in.");
      return;
    }
    router.replace("/admin");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="w-full max-w-md rounded-[28px] border border-white/10 bg-white/[0.055] p-7 shadow-2xl backdrop-blur sm:p-9">
      <div className="mb-8">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-white/45">Yazan Hamarneh</p>
        <h1 className="text-4xl font-semibold tracking-[-0.05em] text-white">CMS Dashboard</h1>
        <p className="mt-3 text-sm leading-6 text-white/50">Sign in to edit the website, categories and photography galleries.</p>
      </div>
      <label className="block text-xs font-semibold uppercase tracking-[0.16em] text-white/55">Admin password</label>
      <input
        autoFocus
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        className="mt-2 w-full rounded-2xl border border-white/10 bg-black/25 px-4 py-3.5 text-white outline-none transition focus:border-white/35"
        placeholder="••••••••••••"
      />
      {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
      <button disabled={loading || !password} className="mt-6 w-full rounded-2xl bg-white px-5 py-3.5 text-sm font-semibold text-black transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40">
        {loading ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
