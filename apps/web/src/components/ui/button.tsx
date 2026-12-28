import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/ui/cn";

type Variant = "filled" | "tinted" | "gray" | "plain" | "destructive";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  filled: "white-button",
  tinted: "bg-fill-3 text-label shadow-card",
  gray: "bg-fill-3 text-label shadow-card",
  plain: "bg-transparent text-tint",
  destructive: "bg-[color-mix(in_srgb,var(--red)_14%,transparent)] text-ios-red",
};

const sizes: Record<Size, string> = {
  sm: "h-[38px] px-4 text-subhead font-semibold rounded-full gap-1.5",
  md: "h-12 px-5 text-callout font-semibold rounded-full gap-2",
  lg: "h-[58px] px-6 text-body font-semibold rounded-full gap-2",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant | undefined;
  size?: Size | undefined;
  block?: boolean | undefined;
  icon?: ReactNode | undefined;
}

export function Button({
  variant = "filled",
  size = "md",
  block = false,
  icon,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "pressable inline-flex select-none items-center justify-center whitespace-nowrap disabled:opacity-40 [&>svg]:shrink-0",
        variants[variant],
        sizes[size],
        block && "w-full",
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}

interface ButtonLinkProps {
  href: string;
  variant?: Variant | undefined;
  size?: Size | undefined;
  block?: boolean | undefined;
  icon?: ReactNode | undefined;
  className?: string | undefined;
  children: ReactNode;
}

export function ButtonLink({
  href,
  variant = "filled",
  size = "md",
  block = false,
  icon,
  className,
  children,
}: ButtonLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "pressable inline-flex select-none items-center justify-center whitespace-nowrap",
        variants[variant],
        sizes[size],
        block && "w-full",
        className,
      )}
    >
      {icon}
      {children}
    </Link>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: "gray" | "tint" | "plain" | undefined;
  size?: number | undefined;
}

/** Circular toolbar button, like the ones in iOS navigation bars and sheets. */
export function IconButton({
  label,
  tone = "gray",
  size = 42,
  className,
  children,
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      style={{ width: size, height: size }}
      className={cn(
        "pressable inline-flex shrink-0 items-center justify-center rounded-full disabled:opacity-40",
        tone === "gray" && "bg-fill-3 text-label shadow-card",
        tone === "tint" && "bg-fill-3 text-label shadow-card",
        tone === "plain" && "text-tint",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
