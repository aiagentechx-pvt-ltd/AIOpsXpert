"use client"

import { useTheme } from "next-themes"
import { Toaster as SonnerToaster } from "sonner"

/** Shows the toasts that pages send with `toast` from `sonner`. Rendered once, in the root layout. */
const Toaster = () => {
  const { resolvedTheme } = useTheme()

  // At the top, a toast covers the app's top bar for a moment rather than the buttons of the page.
  return <SonnerToaster theme={resolvedTheme === "dark" ? "dark" : "light"} position="top-center" />
}

export { Toaster }
