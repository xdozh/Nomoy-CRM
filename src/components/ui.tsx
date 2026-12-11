"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { useEffect, useState, type ReactNode, type InputHTMLAttributes, type TextareaHTMLAttributes, type ButtonHTMLAttributes } from "react";
import { cn, initials } from "@/lib/utils";

/* ── Page header: iOS large title that collapses into a compact bar on scroll ── */
export function Page({
  title,
  back,
  action,
  children,
  subtitle,
  compact,
}: {
  compact?: boolean;
  title: string;
  back?: string | true;
  action?: ReactNode;
  children: ReactNode;
  subtitle?: ReactNode;
}) {
  const [scrolled, setScrolled] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 36);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const backBtn = back ? (
    typeof back === "string" ? (
      <Link href={back} className="flex items-center text-tint -ml-2 press">
        <ChevronLeft className="size-7" strokeWidth={2.2} />
        <span className="text-[17px]">Back</span>
      </Link>
    ) : (
      <button onClick={() => router.back()} className="flex items-center text-tint -ml-2 press">
        <ChevronLeft className="size-7" strokeWidth={2.2} />
        <span className="text-[17px]">Back</span>
      </button>
    )
  ) : null;
  return (
    <div className="mx-auto w-full max-w-3xl">
      <div
        className={cn(
          "sticky top-0 z-30 pt-safe transition-colors",
          scrolled || compact ? "bg-bar blur-bar border-b border-separator" : "bg-transparent border-b border-transparent",
        )}
      >
        <div className="flex h-11 items-center justify-between px-4">
          <div className="min-w-16">{backBtn}</div>
          <div
            className={cn(
              "truncate text-[17px] font-semibold transition-opacity",
              (scrolled && !compact) || (compact && scrolled) ? "opacity-100" : "opacity-0",
            )}
          >
            {title}
          </div>
          <div className="flex min-w-16 justify-end gap-3">{action}</div>
        </div>
      </div>
      <div className={cn("px-4 pb-2 pt-1", compact && "hidden")}>
        <h1 className="font-[family-name:var(--font-display)] text-[34px] font-bold leading-tight tracking-tight">{title}</h1>
        {subtitle && <div className="mt-0.5 text-[15px] text-label-2">{subtitle}</div>}
      </div>
      <div className="px-4 pb-32 md:pb-12">{children}</div>
    </div>
  );
}

/* ── Inset grouped list ── */
export function Group({ title, footer, children, className }: { title?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("mt-6", className)}>
      {title && <h2 className="mb-1.5 px-4 text-[13px] uppercase tracking-wide text-label-2">{title}</h2>}
      <div className="overflow-hidden rounded-[12px] bg-elevated">{children}</div>
      {footer && <p className="mt-1.5 px-4 text-[13px] text-label-2">{footer}</p>}
    </section>
  );
}

export function Row({
  href,
  onClick,
  icon,
  title,
  subtitle,
  detail,
  chevron,
  className,
  destructive,
}: {
  href?: string;
  onClick?: () => void;
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  detail?: ReactNode;
  chevron?: boolean;
  className?: string;
  destructive?: boolean;
}) {
  const inner = (
    <div className={cn("group flex min-h-11 items-center gap-3 pl-4", className)}>
      {icon && <div className="shrink-0">{icon}</div>}
      <div className="flex min-w-0 flex-1 items-center gap-2 border-b border-separator py-2.5 pr-4 group-last:border-b-0">
        <div className="min-w-0 flex-1">
          <div className={cn("truncate text-[17px]", destructive && "text-red")}>{title}</div>
          {subtitle && <div className="truncate text-[15px] text-label-2">{subtitle}</div>}
        </div>
        {detail && <div className="shrink-0 text-[15px] text-label-2">{detail}</div>}
        {(chevron ?? !!href) && <ChevronRight className="size-4 shrink-0 text-label-3" strokeWidth={2.5} />}
      </div>
    </div>
  );
  if (href)
    return (
      <Link href={href} className="block last:[&>div>div]:border-b-0 active:bg-fill">
        {inner}
      </Link>
    );
  if (onClick)
    return (
      <button onClick={onClick} className="block w-full text-left last:[&>div>div]:border-b-0 active:bg-fill">
        {inner}
      </button>
    );
  return <div className="last:[&>div>div]:border-b-0">{inner}</div>;
}

/* ── Form fields inside a Group ── */
export function Field({ label, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  return (
    <label className={cn("flex min-h-11 items-center gap-3 border-b border-separator pl-4 last:border-b-0", className)}>
      {label && <span className="w-24 shrink-0 text-[15px] text-label-2">{label}</span>}
      <input
        {...props}
        className="min-w-0 flex-1 bg-transparent py-2.5 pr-4 text-[17px] outline-none placeholder:text-label-3"
      />
    </label>
  );
}

export function TextArea({ label, className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  return (
    <label className={cn("block border-b border-separator px-4 py-2.5 last:border-b-0", className)}>
      {label && <span className="mb-1 block text-[13px] text-label-2">{label}</span>}
      <textarea
        rows={3}
        {...props}
        className="block w-full resize-none bg-transparent text-[17px] outline-none placeholder:text-label-3"
      />
    </label>
  );
}

/* ── Buttons ── */
export function Button({
  variant = "primary",
  loading,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "plain" | "destructive"; loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={cn(
        "press inline-flex h-[50px] items-center justify-center gap-2 rounded-[14px] px-5 text-[17px] font-semibold disabled:opacity-50",
        variant === "primary" && "bg-tint text-white",
        variant === "secondary" && "bg-fill text-tint",
        variant === "plain" && "text-tint",
        variant === "destructive" && "bg-fill text-red",
        className,
      )}
    >
      {loading && <Loader2 className="size-5 animate-spin" />}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("size-6 animate-spin text-label-2", className)} />;
}

export function Loading() {
  return (
    <div className="flex justify-center py-16">
      <Spinner />
    </div>
  );
}

export function Empty({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center">
      {icon && <div className="mb-3 text-label-3">{icon}</div>}
      <div className="text-[20px] font-semibold">{title}</div>
      {body && <p className="mt-1 text-[15px] text-label-2">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const AVATAR_COLORS = ["#ff9500", "#34c759", "#5ac8fa", "#0a84ff", "#5856d6", "#af52de", "#ff2d55", "#a2845e"];
export function Avatar({ name, size = 40, src }: { name: string; size?: number; src?: string | null }) {
  const color = AVATAR_COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  if (src)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.4, background: `linear-gradient(180deg, ${color}cc, ${color})` }}
    >
      {initials(name) || "?"}
    </div>
  );
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "press shrink-0 rounded-full px-3.5 py-1.5 text-[15px] font-medium",
        active ? "bg-label text-bg" : "bg-elevated text-label",
      )}
    >
      {children}
    </button>
  );
}

export function Badge({ tone = "gray", children }: { tone?: "gray" | "red" | "orange" | "green" | "blue"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-semibold",
        tone === "gray" && "bg-fill text-label-2",
        tone === "red" && "bg-red/15 text-red",
        tone === "orange" && "bg-orange/15 text-orange",
        tone === "green" && "bg-green/15 text-green",
        tone === "blue" && "bg-tint/15 text-tint",
      )}
    >
      {children}
    </span>
  );
}

/* ── Bottom sheet (iOS style) ── */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      <div className="animate-fade absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="animate-sheet relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[14px] bg-bg pb-safe md:rounded-[14px]">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-bg/90 blur-bar px-4 pb-2 pt-3">
          <div className="w-8" />
          <div className="text-[17px] font-semibold">{title}</div>
          <button onClick={onClose} className="press flex size-8 items-center justify-center rounded-full bg-fill">
            <X className="size-4 text-label-2" strokeWidth={2.5} />
          </button>
        </div>
        <div className="px-4 pb-6">{children}</div>
      </div>
    </div>
  );
}

/* ── Segmented control ── */
export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="flex rounded-[9px] bg-fill p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 rounded-[7px] py-1.5 text-[13px] font-semibold transition-all",
            value === o.value ? "bg-elevated shadow-sm" : "text-label",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ── Toast ── */
let toastFn: ((msg: string) => void) | null = null;
export function toast(msg: string) {
  toastFn?.(msg);
}
export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    toastFn = (m) => {
      setMsg(m);
      clearTimeout(t);
      t = setTimeout(() => setMsg(null), 2600);
    };
    return () => {
      toastFn = null;
    };
  }, []);
  if (!msg) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-[60] flex justify-center px-4">
      <div className="animate-fade rounded-full bg-label px-4 py-2.5 text-[15px] font-medium text-bg shadow-lg">{msg}</div>
    </div>
  );
}
