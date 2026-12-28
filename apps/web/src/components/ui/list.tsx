import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/ui/cn";
import { IconChevronRight } from "./icons";

/*
 * Inset grouped list, the backbone of iOS Settings/Health:
 * a rounded section on the grouped background, rows separated by an inset hairline.
 */

interface ListSectionProps {
  header?: ReactNode | undefined;
  footer?: ReactNode | undefined;
  action?: ReactNode | undefined;
  children: ReactNode;
  className?: string | undefined;
}

export function ListSection({ header, footer, action, children, className }: ListSectionProps) {
  return (
    <section className={cn("grid gap-1.5", className)}>
      {header || action ? (
        <div className="flex items-end justify-between gap-3 px-4">
          {header ? (
            <h2 className="text-footnote font-normal uppercase tracking-[0.02em] text-label-2">{header}</h2>
          ) : (
            <span />
          )}
          {action}
        </div>
      ) : null}
      <div className="overflow-hidden rounded-group bg-grouped-2 shadow-card">{children}</div>
      {footer ? <p className="px-4 text-footnote text-label-2">{footer}</p> : null}
    </section>
  );
}

/** A section title in the bold "Summary" style used by Health and Fitness. */
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-1">
      <h2 className="text-title3 font-bold tracking-tight text-label">{children}</h2>
      {action}
    </div>
  );
}

interface RowIconProps {
  color: string;
  children: ReactNode;
}

/** Rounded-square glyph tile used at the start of Settings rows. */
export function RowIcon({ color, children }: RowIconProps) {
  return (
    <span
      className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] text-white"
      style={{ background: color }}
    >
      {children}
    </span>
  );
}

interface ListRowProps {
  title: ReactNode;
  subtitle?: ReactNode | undefined;
  value?: ReactNode | undefined;
  leading?: ReactNode | undefined;
  trailing?: ReactNode | undefined;
  chevron?: boolean | undefined;
  href?: string | undefined;
  onClick?: (() => void) | undefined;
  destructive?: boolean | undefined;
  disabled?: boolean | undefined;
  className?: string | undefined;
}

export function ListRow({
  title,
  subtitle,
  value,
  leading,
  trailing,
  chevron,
  href,
  onClick,
  destructive,
  disabled,
  className,
}: ListRowProps) {
  const interactive = Boolean(href || onClick);
  const showChevron = chevron ?? interactive;

  const body = (
    <>
      {leading ? <span className="flex shrink-0 items-center py-2 pl-4">{leading}</span> : null}
      <span
        className={cn(
          "row-body flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2.5 pr-4",
          leading ? "ml-3" : "ml-4",
        )}
      >
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block truncate text-body",
              destructive ? "text-ios-red" : "text-label",
              disabled && "text-label-3",
            )}
          >
            {title}
          </span>
          {subtitle ? <span className="mt-0.5 block text-subhead text-label-2">{subtitle}</span> : null}
        </span>
        {value !== undefined ? (
          <span className="shrink-0 text-body text-label-2 tabular-nums">{value}</span>
        ) : null}
        {trailing}
        {showChevron ? <IconChevronRight size={16} className="shrink-0 text-label-3" strokeWidth={2.4} /> : null}
      </span>
    </>
  );

  const classes = cn(
    "group-row flex w-full items-stretch text-left",
    interactive && !disabled && "row-press transition-colors",
    className,
  );

  if (href && !disabled) {
    return (
      <Link href={href} className={classes}>
        {body}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} className={classes}>
        {body}
      </button>
    );
  }

  return <div className={classes}>{body}</div>;
}

/** Widget-style card used on summary screens. */
export function Card({
  children,
  className,
  onClick,
  href,
}: {
  children: ReactNode;
  className?: string | undefined;
  onClick?: (() => void) | undefined;
  href?: string | undefined;
}) {
  const classes = cn(
    "block w-full rounded-card bg-grouped-2 p-4 text-left shadow-card",
    (onClick || href) && "pressable",
    className,
  );

  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={classes}>
        {children}
      </button>
    );
  }

  return <div className={classes}>{children}</div>;
}

/** Small colored caption that heads a Health-style card ("♥ Readiness   10:24"). */
export function CardEyebrow({
  icon,
  color,
  children,
  trailing,
}: {
  icon?: ReactNode | undefined;
  color: string;
  children: ReactNode;
  trailing?: ReactNode | undefined;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 text-subhead font-semibold" style={{ color }}>
        {icon}
        {children}
      </span>
      <span className="flex items-center gap-1 text-footnote text-label-2">
        {trailing}
        <IconChevronRight size={14} strokeWidth={2.4} className="text-label-3" />
      </span>
    </div>
  );
}
