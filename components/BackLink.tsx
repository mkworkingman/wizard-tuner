import Link from "next/link"
import type * as React from "react"

import { cn } from "@/lib/utils"

export type BackLinkProps = Omit<React.ComponentProps<typeof Link>, "children"> & {
  children: React.ReactNode
}

/** Link from a sub-page back to its parent page. */
export function BackLink({ className, children, ...props }: BackLinkProps) {
  return (
    <Link
      data-slot="back-link"
      className={cn(
        "w-fit text-muted-foreground underline-offset-4 focus-ring hover:text-foreground hover:underline",
        className,
      )}
      {...props}
    >
      {children}
    </Link>
  )
}
