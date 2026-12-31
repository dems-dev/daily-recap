"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

/** Centered at every width. */
const CENTERED =
  "top-1/2 left-1/2 max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl duration-100 sm:max-w-sm data-open:zoom-in-95 data-closed:zoom-out-95"

/** Bottom sheet below md, centered dialog from md up. Grows with its content, then scrolls. */
const SHEET = cn(
  "max-h-[90dvh] overflow-y-auto overscroll-contain has-data-[slot=dialog-footer]:pb-0",
  "max-md:inset-x-0 max-md:bottom-0 max-md:rounded-t-3xl max-md:pb-[calc(1rem+env(safe-area-inset-bottom))] max-md:duration-200 max-md:data-open:slide-in-from-bottom max-md:data-closed:slide-out-to-bottom",
  // Drag handle, visual only.
  "max-md:before:mx-auto max-md:before:h-1 max-md:before:w-10 max-md:before:rounded-full max-md:before:bg-muted-foreground/30",
  // Keeps a focused field clear of the sticky footer.
  "max-md:has-data-[slot=dialog-footer]:scroll-pb-24",
  "max-md:[&_[data-slot=input]]:h-11 max-md:[&_[data-slot=select-trigger]]:h-11 max-md:[&_select]:h-11 max-md:[&_select]:text-base",
  "md:top-1/2 md:left-1/2 md:max-w-sm md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:duration-100 md:data-open:zoom-in-95 md:data-closed:zoom-out-95"
)

/** The on-screen keyboard shrinks the sheet after focus, which can leave the field behind the footer. */
function keepFocusVisible(popup: HTMLElement | null) {
  if (!popup) return
  const observer = new ResizeObserver(() => {
    const el = document.activeElement
    if (el?.matches("input, textarea") && popup.contains(el)) el.scrollIntoView({ block: "nearest" })
  })
  observer.observe(popup)
  return () => observer.disconnect()
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  centered = false,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
  /** Opt out of the mobile bottom sheet. */
  centered?: boolean
}) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        ref={keepFocusVisible}
        data-slot="dialog-content"
        className={cn(
          "fixed z-50 grid w-full gap-4 bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 outline-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
          centered ? CENTERED : SHEET,
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button
                variant="ghost"
                className={cn("absolute top-2 right-2", !centered && "max-md:size-11")}
                size="icon-sm"
              />
            }
          >
            <XIcon
            />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  )
}

/**
 * On mobile the buttons share one row in equal widths, to leave room for the form above
 * the keyboard. A label that does not fit its share moves to a row of its own.
 */
const FOOTER_ROW =
  "max-md:flex-wrap max-md:*:grow max-md:*:basis-[calc((100%-0.5rem)/2)] max-md:[&:has(>:nth-child(3))>*]:basis-[calc((100%-1rem)/3)]"

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "sticky bottom-0 -mx-4 flex gap-2 border-t bg-[color-mix(in_oklab,var(--muted)_50%,var(--popover))] p-4 max-md:pb-[calc(1rem+env(safe-area-inset-bottom))] max-md:*:data-[slot=button]:h-11 md:justify-end md:rounded-b-xl",
        FOOTER_ROW,
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          Close
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-base leading-none font-medium",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
