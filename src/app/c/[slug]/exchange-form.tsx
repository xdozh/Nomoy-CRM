"use client";
import { useState } from "react";
import { Check, Loader2 } from "lucide-react";

export function ExchangeForm({ slug, src, accent }: { slug: string; src?: string; accent: string }) {
  const [f, setF] = useState({ name: "", email: "", phone: "", company: "", title: "", message: "", website: "" });
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const input = "h-[50px] w-full rounded-[12px] bg-white/[0.07] px-4 text-[17px] text-white outline-none ring-1 ring-white/10 placeholder:text-white/35 focus:ring-white/30";
  if (state === "done")
    return (
      <div className="mt-5 flex items-center gap-3 rounded-[14px] bg-white/[0.07] p-4 text-[15px]">
        <div className="flex size-8 items-center justify-center rounded-full" style={{ background: accent }}>
          <Check className="size-5" />
        </div>
        Thanks — your details were sent.
      </div>
    );
  return (
    <form
      className="mt-5 space-y-2.5"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("busy");
        const r = await fetch("/api/card/exchange", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...f, slug, src }),
        });
        setState(r.ok ? "done" : "error");
      }}
    >
      <input required className={input} placeholder="Your name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" />
      <input className={input} type="email" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
      <input className={input} type="tel" placeholder="Phone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="tel" />
      <div className="grid grid-cols-2 gap-2.5">
        <input className={input} placeholder="Company" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} autoComplete="organization" />
        <input className={input} placeholder="Role" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoComplete="organization-title" />
      </div>
      <textarea className={`${input} h-auto py-3`} rows={2} placeholder="Note (optional)" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
      {/* honeypot */}
      <input tabIndex={-1} autoComplete="off" className="hidden" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
      <button disabled={state === "busy" || (!f.email && !f.phone)} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] text-[17px] font-semibold disabled:opacity-50" style={{ background: accent }}>
        {state === "busy" && <Loader2 className="size-5 animate-spin" />} Send my details
      </button>
      {state === "error" && <p className="text-[14px] text-[#ff453a]">Something went wrong. Please try again.</p>}
    </form>
  );
}
