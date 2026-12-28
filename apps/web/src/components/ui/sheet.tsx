"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useDragControls, type PanInfo } from "framer-motion";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { cn } from "@/lib/ui/cn";
import { IconClose } from "./icons";

const sheetSpring = { type: "spring", damping: 34, stiffness: 380, mass: 0.9 } as const;

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Visually hide the title (it stays for screen readers). */
  hideTitle?: boolean | undefined;
  description?: string | undefined;
  leading?: ReactNode | undefined;
  trailing?: ReactNode | undefined;
  /** "large" fills the screen like a full iOS page sheet; "auto" hugs its content. */
  size?: "auto" | "large" | undefined;
  footer?: ReactNode | undefined;
  dark?: boolean | undefined;
  children: ReactNode;
}

/**
 * iOS page sheet: slides up with a spring, dims the page, closes on swipe down
 * from the grabber/header, on tapping the dimmed area or with Escape.
 * On wide screens it becomes a centered form sheet.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  hideTitle,
  description,
  leading,
  trailing,
  size = "auto",
  footer,
  dark,
  children,
}: SheetProps) {
  const dragControls = useDragControls();

  const startDrag = (event: ReactPointerEvent) => {
    if ((event.target as HTMLElement).closest("button, a, input, textarea, select")) {
      return;
    }

    dragControls.start(event);
  };

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 700) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-black/40"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              />
            </Dialog.Overlay>
            <Dialog.Content
              forceMount
              onPointerDown={(event) => {
                if (event.target === event.currentTarget) {
                  onOpenChange(false);
                }
              }}
              className={cn(
                "fixed inset-0 z-50 flex items-end justify-center outline-none md:items-center md:p-6",
                dark && "theme-dark",
              )}
            >
              <motion.div
                drag="y"
                dragControls={dragControls}
                dragListener={false}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.7 }}
                onDragEnd={handleDragEnd}
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={sheetSpring}
                className={cn(
                  "relative flex w-full flex-col overflow-hidden rounded-t-[14px] bg-grouped text-label shadow-float md:max-w-[540px] md:rounded-[14px]",
                  size === "large"
                    ? "h-[calc(100dvh-env(safe-area-inset-top)-10px)] md:h-[min(88dvh,820px)]"
                    : "max-h-[calc(100dvh-env(safe-area-inset-top)-10px)] md:max-h-[88dvh]",
                )}
              >
                <div onPointerDown={startDrag} className="shrink-0 touch-none select-none">
                  <div className="flex justify-center pt-[5px] pb-1">
                    <span className="h-[5px] w-9 rounded-full bg-label-3" />
                  </div>
                  <div className="grid min-h-11 grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pb-2">
                    <div className="flex justify-start">{leading}</div>
                    <Dialog.Title
                      className={cn(
                        "max-w-[60vw] truncate text-center text-headline font-semibold",
                        hideTitle && "sr-only",
                      )}
                    >
                      {title}
                    </Dialog.Title>
                    <div className="flex justify-end">
                      {trailing ?? (
                        <Dialog.Close
                          aria-label="Cerrar"
                          className="pressable flex h-[30px] w-[30px] items-center justify-center rounded-full bg-fill-3 text-label-2"
                        >
                          <IconClose size={14} strokeWidth={2.6} />
                        </Dialog.Close>
                      )}
                    </div>
                  </div>
                  {description ? (
                    <Dialog.Description className="px-5 pb-3 text-center text-footnote text-label-2">
                      {description}
                    </Dialog.Description>
                  ) : (
                    <Dialog.Description className="sr-only">{title}</Dialog.Description>
                  )}
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(env(safe-area-inset-bottom),20px)]">
                  {children}
                </div>

                {footer ? (
                  <div className="material hairline-t shrink-0 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)]">
                    {footer}
                  </div>
                ) : null}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}

/** Text button for sheet nav bars ("Cancelar", "Listo"). */
export function SheetTextButton({
  children,
  onClick,
  bold,
  disabled,
  type = "button",
  form,
}: {
  children: ReactNode;
  onClick?: (() => void) | undefined;
  bold?: boolean | undefined;
  disabled?: boolean | undefined;
  type?: "button" | "submit" | undefined;
  form?: string | undefined;
}) {
  return (
    <button
      type={type}
      form={form}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "pressable -mx-1 px-1 text-body text-tint disabled:text-label-3",
        bold && "font-semibold",
      )}
    >
      {children}
    </button>
  );
}

interface ActionSheetAction {
  label: string;
  onSelect: () => void;
  destructive?: boolean | undefined;
  bold?: boolean | undefined;
}

interface ActionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string | undefined;
  message?: string | undefined;
  actions: ActionSheetAction[];
  cancelLabel?: string | undefined;
  dark?: boolean | undefined;
}

/** iOS action sheet: grouped choices plus a separate Cancel button. */
export function ActionSheet({
  open,
  onOpenChange,
  title,
  message,
  actions,
  cancelLabel = "Cancelar",
  dark,
}: ActionSheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-[60] bg-black/40"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            </Dialog.Overlay>
            <Dialog.Content
              forceMount
              onPointerDown={(event) => {
                if (event.target === event.currentTarget) {
                  onOpenChange(false);
                }
              }}
              className={cn(
                "fixed inset-0 z-[60] flex items-end justify-center px-2 pb-[max(env(safe-area-inset-bottom),8px)] outline-none md:items-center",
                dark && "theme-dark",
              )}
            >
              <motion.div
                initial={{ y: "110%" }}
                animate={{ y: 0 }}
                exit={{ y: "110%" }}
                transition={sheetSpring}
                className="grid w-full max-w-[420px] gap-2"
              >
                <div className="material-thick overflow-hidden rounded-[14px] text-center">
                  {title || message ? (
                    <div className="hairline-b px-4 py-3.5">
                      {title ? (
                        <Dialog.Title className="text-footnote font-semibold text-label-2">{title}</Dialog.Title>
                      ) : (
                        <Dialog.Title className="sr-only">Opciones</Dialog.Title>
                      )}
                      {message ? (
                        <Dialog.Description className="mt-1 text-footnote text-label-2">{message}</Dialog.Description>
                      ) : null}
                    </div>
                  ) : (
                    <Dialog.Title className="sr-only">Opciones</Dialog.Title>
                  )}
                  {!message ? <Dialog.Description className="sr-only">{title ?? "Opciones"}</Dialog.Description> : null}
                  {actions.map((action, index) => (
                    <button
                      key={action.label}
                      type="button"
                      onClick={() => {
                        onOpenChange(false);
                        action.onSelect();
                      }}
                      className={cn(
                        "row-press block h-[57px] w-full text-title3",
                        index < actions.length - 1 && "hairline-b",
                        action.destructive ? "text-ios-red" : "text-tint",
                        action.bold && "font-semibold",
                      )}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
                <Dialog.Close className="row-press h-[57px] w-full rounded-[14px] bg-elevated text-title3 font-semibold text-tint">
                  {cancelLabel}
                </Dialog.Close>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}
