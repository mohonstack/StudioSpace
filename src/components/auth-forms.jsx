"use client"

import { useState, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { authClient } from "@/lib/auth-client"

/** Exchanges the fresh BetterAuth session for the HTTPOnly JWT cookie. */
async function mintJwt() {
  const res = await fetch("/api/token", { method: "POST" })
  return res.ok
}

function useNextPath() {
  const params = useSearchParams()
  const next = params.get("next") || "/"
  return next.startsWith("/") && !next.startsWith("//") ? next : "/"
}

function GoogleButton({ next, label }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)

  async function signInWithGoogle() {
    setPending(true)
    setError(null)
    // Redirects to Google and back to `next`; the JWT is minted on return
    // (SiteHeader / proxy) from the verified session — never from input.
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: next,
    })
    if (error) {
      setError(error.message || "Google sign-in is unavailable.")
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={pending}
        className="flex h-11 items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-white text-sm font-semibold text-zinc-900 hover:bg-zinc-200 disabled:opacity-50"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
        </svg>
        {pending ? "Redirecting…" : label}
      </button>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  )
}

function Divider() {
  return (
    <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-zinc-500">
      <span className="h-px flex-1 bg-zinc-800" />
      or
      <span className="h-px flex-1 bg-zinc-800" />
    </div>
  )
}

function FormShell({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto w-full max-w-md flex-1 px-4 py-14">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 sm:p-8">
        <h1 className="text-2xl font-semibold text-white">{title}</h1>
        <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>
        <div className="mt-6 flex flex-col gap-4">{children}</div>
        <p className="mt-6 text-center text-sm text-zinc-400">{footer}</p>
      </div>
    </div>
  )
}

function Field({ label, type, value, onChange, placeholder, autoComplete }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-zinc-300">{label}</span>
      <input
        type={type}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="h-11 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
      />
    </label>
  )
}

function SignInFormInner() {
  const router = useRouter()
  const next = useNextPath()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError(null)
    setPending(true)
    const { error: signInError } = await authClient.signIn.email({ email, password })
    if (signInError) {
      setError(signInError.message || "Invalid email or password.")
      setPending(false)
      return
    }
    // Session cookie is set — now mint the HTTPOnly JWT, then continue.
    await mintJwt()
    router.push(next)
    router.refresh()
  }

  return (
    <FormShell
      title="Sign in"
      subtitle="Welcome back — book your next session."
      footer={
        <>
          No account yet?{" "}
          <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-medium text-violet-400 hover:text-violet-300">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Email" type="email" value={email} onChange={setEmail} placeholder="you@example.com" autoComplete="email" />
        <Field label="Password" type="password" value={password} onChange={setPassword} placeholder="••••••••" autoComplete="current-password" />
        {error && (
          <p className="rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">{error}</p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-lg bg-white text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <Divider />
      <GoogleButton next={next} label="Continue with Google" />
    </FormShell>
  )
}

function SignUpFormInner() {
  const router = useRouter()
  const next = useNextPath()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError(null)
    if (password.length < 6) {
      setError("Password must be at least 6 characters.")
      return
    }
    setPending(true)
    // name/email/password go to BetterAuth only — the stored profile is
    // name + email (+ photo from Google later); nothing here is trusted by
    // the API, which reads identity from MongoDB.
    const { error: signUpError } = await authClient.signUp.email({ name, email, password })
    if (signUpError) {
      setError(signUpError.message || "Could not create the account.")
      setPending(false)
      return
    }
    await mintJwt()
    router.push(next)
    router.refresh()
  }

  return (
    <FormShell
      title="Create account"
      subtitle="Register with email — or use Google."
      footer={
        <>
          Already registered?{" "}
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-medium text-violet-400 hover:text-violet-300">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Name" type="text" value={name} onChange={setName} placeholder="Jane Doe" autoComplete="name" />
        <Field label="Email" type="email" value={email} onChange={setEmail} placeholder="you@example.com" autoComplete="email" />
        <Field label="Password" type="password" value={password} onChange={setPassword} placeholder="At least 6 characters" autoComplete="new-password" />
        {error && (
          <p className="rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">{error}</p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-lg bg-white text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
        >
          {pending ? "Creating account…" : "Create account"}
        </button>
      </form>
      <Divider />
      <GoogleButton next={next} label="Continue with Google" />
    </FormShell>
  )
}

/** Suspense is required: the forms read ?next= via useSearchParams. */
export function SignInForm() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-zinc-500">Loading…</div>}>
      <SignInFormInner />
    </Suspense>
  )
}

export function SignUpForm() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-zinc-500">Loading…</div>}>
      <SignUpFormInner />
    </Suspense>
  )
}
