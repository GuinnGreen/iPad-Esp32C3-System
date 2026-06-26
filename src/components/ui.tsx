import React from "react";

type GlassPanelProps = React.PropsWithChildren<{
  className?: string;
  as?: "section" | "div";
}>;

export function GlassPanel({ children, className = "", as = "section" }: GlassPanelProps) {
  const Component = as;
  return (
    <Component className={["glass-panel", className].filter(Boolean).join(" ")}>
      {children}
    </Component>
  );
}

type PageHeaderProps = {
  title: string;
  description: string;
  action?: React.ReactNode;
};

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-normal text-stone-950 sm:text-3xl">{title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-600">{description}</p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

type MetricCardProps = {
  label: string;
  value: string;
  tone?: "sage" | "mist" | "amber" | "rose" | "stone";
  detail?: string;
};

export function MetricCard({ label, value, detail, tone = "stone" }: MetricCardProps) {
  return (
    <GlassPanel className="relative p-4">
      <div className="flex min-h-20 items-center justify-center">
        <div className="text-center">
          <p className="text-xs font-medium text-stone-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-normal text-stone-950">{value}</p>
          {detail ? <p className="mt-1 text-xs text-stone-500">{detail}</p> : null}
        </div>
        <span className={["absolute right-4 top-4 h-2.5 w-2.5 rounded-full", toneDotClass(tone)].join(" ")} />
      </div>
    </GlassPanel>
  );
}

type StatusBadgeProps = {
  children: React.ReactNode;
  tone?: "online" | "normal" | "warning" | "offline" | "muted" | "info";
};

export function StatusBadge({ children, tone = "muted" }: StatusBadgeProps) {
  return <span className={["status-badge", statusToneClass(tone)].join(" ")}>{children}</span>;
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary";
};

export function PrimaryButton({ className = "", variant = "primary", children, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      className={[
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-sage-500/40 disabled:cursor-not-allowed disabled:opacity-55",
        variant === "primary"
          ? "bg-stone-950 text-white shadow-sm shadow-stone-950/10 hover:bg-stone-800"
          : "border border-white/70 bg-white/50 text-stone-800 hover:bg-white/80",
        className
      ].join(" ")}
    >
      {children}
    </button>
  );
}

export function DataTableShell({ children, className = "" }: React.PropsWithChildren<{ className?: string }>) {
  return (
    <GlassPanel className={["overflow-hidden p-0", className].filter(Boolean).join(" ")}>
      <div className="overflow-x-auto">{children}</div>
    </GlassPanel>
  );
}

function toneDotClass(tone: NonNullable<MetricCardProps["tone"]>): string {
  switch (tone) {
    case "sage":
      return "bg-sage-500";
    case "mist":
      return "bg-mist-500";
    case "amber":
      return "bg-amber-500";
    case "rose":
      return "bg-rose-400";
    default:
      return "bg-stone-400";
  }
}

function statusToneClass(tone: NonNullable<StatusBadgeProps["tone"]>): string {
  switch (tone) {
    case "online":
    case "normal":
      return "bg-sage-100 text-sage-800 ring-sage-200/80";
    case "warning":
      return "bg-amber-100 text-amber-800 ring-amber-200/80";
    case "offline":
      return "bg-rose-100 text-rose-800 ring-rose-200/80";
    case "info":
      return "bg-mist-100 text-mist-800 ring-mist-200/80";
    default:
      return "bg-stone-100 text-stone-600 ring-stone-200/80";
  }
}
