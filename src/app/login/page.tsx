"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (error) setErr(error.message === "Invalid login credentials" ? "Wrong email or password" : error.message);
    else location.href = "/";
  }

  const input =
    "h-[52px] w-full rounded-[14px] bg-white/10 px-4 text-white outline-none placeholder:text-white/40 focus:bg-white/15";
  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-black px-6 pb-10 pt-safe text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{ background: "radial-gradient(80% 50% at 50% 0%, #1d3b66 0%, transparent 70%)" }}
      />
      <div className="relative mt-20 md:mx-auto md:mt-32 md:w-full md:max-w-md">
        <div className="text-[12px] font-semibold uppercase tracking-[0.35em] text-white/50">Nomoy</div>
        <h1 className="mt-3 text-[44px] font-bold leading-[1.02] tracking-tight">
          Every person
          <br />
          you meet.
          <br />
          <span className="text-white/40">Remembered.</span>
        </h1>
      </div>

      <div className="relative md:mx-auto md:mb-32 md:w-full md:max-w-md">
        <form onSubmit={signIn} className="space-y-3">
          <input type="email" required autoComplete="username" inputMode="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
          <input type="password" required autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
          <button disabled={busy} className="press flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-white text-[17px] font-semibold text-black disabled:opacity-60">
            {busy && <Loader2 className="size-5 animate-spin" />} Sign in
          </button>
        </form>
        {err && <p className="mt-3 text-center text-[15px] text-[#ff453a]">{err}</p>}
        <p className="mt-4 text-center text-[13px] text-white/40">Forgot your password? Ask an admin to reset it.</p>
      </div>
    </div>
  );
}
