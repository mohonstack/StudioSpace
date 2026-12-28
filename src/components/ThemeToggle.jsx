"use client"

import { useEffect, useState } from "react"

export default function ThemeToggle() {
  const [theme, setTheme] = useState("dark")

  useEffect(() => {
    const root = document.documentElement
    const sync = () => setTheme(root.dataset.theme === "light" ? "light" : "dark")
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] })
    return () => observer.disconnect()
  }, [])

  function toggleTheme() {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"
    document.documentElement.dataset.theme = nextTheme
    try {
      localStorage.setItem("studiospace-theme", nextTheme)
    } catch {
      // The current page still changes even when storage is disabled.
    }
    setTheme(nextTheme)
  }

  return (
    <button type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} className="flex h-8 w-8 items-center justify-center rounded-lg text-lg text-zinc-300 transition hover:bg-zinc-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500">
      <span aria-hidden="true">{theme === "dark" ? "☼" : "☾"}</span>
    </button>
  )
}
