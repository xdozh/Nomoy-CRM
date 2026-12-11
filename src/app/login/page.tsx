"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sb = supabaseBrowser();
  useEffect(() => {
    const e = new URLSearchParams(location.search).get("error");
    if (e) setErr(e);
  }, []);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true, emailRedirectTo: `${location.origin}/auth/callback` },
    });
    setBusy(false);
    if (error) setErr(error.message);
    else setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { error } = await sb.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) setErr(error.message);
    else location.href = "/";
  }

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
        {step === "email" ? (
          <form onSubmit={sendCode} className="space-y-3">
            <input
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              placeholder="Work email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-[52px] w-full rounded-[14px] bg-white/10 px-4 text-white outline-none placeholder:text-white/40 focus:bg-white/15"
            />
            <button disabled={busy} className="press flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-white text-[17px] font-semibold text-black disabled:opacity-60">
              {busy && <Loader2 className="size-5 animate-spin" />} Continue
            </button>
          </form>
        ) : (
          <form onSubmit={verify} className="space-y-3">
            <p className="text-[15px] text-white/60">
              Check <span className="text-white">{email}</span>. Tap the sign-in link in the email, or type the code if the email has one.
            </p>
            <input
              required
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="Code"
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="h-[52px] w-full rounded-[14px] bg-white/10 px-4 text-center text-[22px] tracking-[0.4em] text-white outline-none placeholder:text-[17px] placeholder:tracking-normal placeholder:text-white/40"
            />
            <button disabled={busy} className="press flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-white text-[17px] font-semibold text-black disabled:opacity-60">
              {busy && <Loader2 className="size-5 animate-spin" />} Sign in
            </button>
            <button type="button" onClick={() => setStep("email")} className="w-full py-2 text-[15px] text-white/60">
              Use a different email
            </button>
          </form>
        )}
        {err && <p className="mt-3 text-center text-[15px] text-[#ff453a]">{err}</p>}
      </div>
    </div>
  );
}
