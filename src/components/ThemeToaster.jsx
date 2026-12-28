"use client"

import { useEffect, useState } from "react"
import { Toaster } from "sonner"

export default function ThemeToaster() {
  const [theme, setTheme] = useState("dark")

  useEffect(() => {
    const root = document.documentElement
    const sync = () => setTheme(root.dataset.theme === "light" ? "light" : "dark")
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] })
    return () => observer.disconnect()
  }, [])

  return <Toaster theme={theme} position="top-center" richColors closeButton />
}
