import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/** The brand mark: a small watch face with a pink dot at twelve. */
export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="16" cy="16" r="12.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
      <path d="M16 9.5V16l4.6 2.8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="3.5" r="2.4" fill="var(--color-sun)" />
    </svg>
  );
}

export function Logo({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 rounded-md text-accent" aria-label="Streaming Stipends home">
      <LogoMark />
      {!compact && <span className="text-[15px] font-semibold tracking-tight text-ink">Streaming Stipends</span>}
    </Link>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cx("card", className)}>{children}</section>;
}

export function CardHeader({ title, hint, children }: { title: string; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3">
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/** A plain summary figure: a label, one number, and a line of context. */
export function StatTile({ label, value, hint, emphasis = false }: { label: string; value: ReactNode; hint?: ReactNode; emphasis?: boolean }) {
  return (
    <div className="card p-4 sm:p-5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className={cx("num mt-1.5 truncate font-semibold tracking-tight", emphasis ? "text-[26px] text-accent sm:text-[30px]" : "text-xl sm:text-2xl")}>{value}</p>
      {hint && <p className="mt-1 truncate text-xs text-faint">{hint}</p>}
    </div>
  );
}

type Tone = "green" | "amber" | "red" | "gray" | "blue";
const TONES: Record<Tone, string> = {
  green: "bg-accent-soft text-accent",
  amber: "bg-sun-soft text-warn",
  red: "bg-sun-soft text-warn",
  blue: "bg-info/10 text-info",
  gray: "bg-line text-muted",
};
const STATUS: Record<string, { tone: Tone; label: string }> = {
  streaming: { tone: "green", label: "Streaming" },
  scheduled: { tone: "blue", label: "Scheduled" },
  completed: { tone: "gray", label: "Completed" },
  canceled: { tone: "red", label: "Canceled" },
};

export function Badge({ tone = "gray", children, dot = false }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium", TONES[tone])}>
      {dot && <span className="live-dot size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/** Status is always text + colour, never colour alone. */
export function StatusBadge({ status, live = false }: { status: string; live?: boolean }) {
  const s = STATUS[status] ?? { tone: "gray" as Tone, label: status };
  return <Badge tone={s.tone} dot={live}>{s.label}</Badge>;
}

export function EmptyState({ icon: Icon, title, body, children }: { icon: LucideIcon; title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span className="grid size-10 place-items-center rounded-lg bg-raised text-faint">
        <Icon className="size-5" />
      </span>
      <p className="mt-3 text-sm font-medium">{title}</p>
      {body && <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">{body}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton mb-2 h-8 w-56" />
      <div className="skeleton mb-6 h-4 w-72" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24" />)}
      </div>
      <div className="skeleton mt-4 h-72" />
    </div>
  );
}
