"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { authClient } from "@/lib/auth-client"
import {
  validateSignIn,
  validateSignUp,
  passwordChecks,
} from "@/lib/validation"

/**
 * Login / register forms.
 *
 * - registration fields: name, email, photo URL (optional), password
 * - password policy enforced BOTH here (live checklist) and server-side
 *   in app/api/auth/[...all]/route.js via the same src/lib/validation.js
 * - all feedback goes through Sonner toasts (+ inline field errors)
 * - after a successful sign-in the user lands on ?next=… (intended route)
 * - already-authenticated visitors are redirected away immediately
 * - Google social login on both forms
 */

/** Exchanges the fresh BetterAuth session for the HTTPOnly JWT cookie. */
async function mintJwt() {
  const res = await fetch("/api/token", {
    method: "POST",
    credentials: "include",
  })
  return res.ok
}

/** Only same-site absolute paths ("/…") — never "//evil.com" or URLs. */
function safeNext(raw) {
  const next = raw || "/"
  return next.startsWith("/") && !next.startsWith("//") ? next : "/"
}

/* ------------------------------------------------------------------ */
/* Redirect helpers                                                     */
/* ------------------------------------------------------------------ */

/**
 * Watches the session:
 *   - while pending → shows a skeleton (no flash of the form)
 *   - signed in     → redirect to the intended route (away from auth pages)
 *   - signed out     → render the form
 */
function useAuthRedirect(next) {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()

  useEffect(() => {
    if (!isPending && session?.user) {
      router.replace(safeNext(next))
    }
  }, [isPending, session, next, router])

  return { isPending, signedIn: Boolean(session?.user) }
}

/* ------------------------------------------------------------------ */
/* Shared pieces                                                        */
/* ------------------------------------------------------------------ */

function GoogleButton({ next, label }) {
  const [pending, setPending] = useState(false)

  async function signInWithGoogle() {
    setPending(true)
    // Redirects to Google and back to `next`; the JWT is minted on return
    // (SiteHeader / proxy) from the verified session — never from input.
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: next,
    })
    if (error) {
      toast.error(error.message || "Google sign-in is unavailable.")
      setPending(false)
    }
  }

  return (
    <button
      type="button"
      onClick={signInWithGoogle}
      disabled={pending}
      className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-zinc-700 bg-white text-sm font-semibold text-zinc-900 transition hover:bg-zinc-200 disabled:opacity-50"
    >
      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
      </svg>
      {pending ? "Redirecting…" : label}
    </button>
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

function Field({
  label,
  hint,
  type,
  value,
  onChange,
  placeholder,
  autoComplete,
  error,
  required = true,
  children,
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="flex items-baseline justify-between font-medium text-zinc-300">
        {label}
        {hint && <span className="text-xs font-normal text-zinc-500">{hint}</span>}
      </span>
      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        className={`h-11 rounded-xl border bg-zinc-950/70 px-3.5 text-zinc-100 placeholder:text-zinc-600 transition focus:outline-none focus:ring-2 ${
          error
            ? "border-red-700 focus:border-red-600 focus:ring-red-600/30"
            : "border-zinc-700 focus:border-violet-500 focus:ring-violet-500/25"
        }`}
      />
      {children}
      {error && <span className="text-xs text-red-400">{error}</span>}
    </label>
  )
}

/** Live password policy checklist (same rules as src/lib/validation.js). */
function PasswordChecklist({ password }) {
  const checks = passwordChecks(password)
  return (
    <ul className="mt-1 grid gap-1">
      {checks.map((c) => (
        <li
          key={c.label}
          className={`flex items-center gap-1.5 text-xs transition ${
            c.passed ? "text-emerald-400" : "text-zinc-500"
          }`}
        >
          <span
            className={`flex h-3.5 w-3.5 items-center justify-center rounded-full text-[9px] ${
              c.passed ? "bg-emerald-500/20 text-emerald-400" : "bg-zinc-800 text-zinc-600"
            }`}
          >
            {c.passed ? "✓" : "·"}
          </span>
          {c.label}
        </li>
      ))}
    </ul>
  )
}

/* ------------------------------------------------------------------ */
/* Page shell: premium two-panel layout (stacks on mobile)              */
/* ------------------------------------------------------------------ */

function AuthShell({ eyebrow, title, subtitle, children }) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* Brand panel — decorative, hidden on small screens */}
      <aside className="relative hidden overflow-hidden border-r border-zinc-800 bg-zinc-950 lg:flex lg:w-[45%] lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-violet-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-fuchsia-600/20 blur-3xl" />

        <Link href="/" className="relative flex items-center gap-2.5 font-semibold tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500">
            ▤
          </span>
          <span className="text-lg">StudioSpace</span>
        </Link>

        <div className="relative">
          <h2 className="max-w-sm text-4xl font-semibold leading-tight tracking-tight text-white">
            Book the space,
            <br />
            <span className="bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
              make the work.
            </span>
          </h2>
          <ul className="mt-8 flex flex-col gap-3 text-sm text-zinc-400">
            {[
              "Recording, photo, film & rehearsal studios",
              "Live availability — book by the hour",
              "Manage or cancel your bookings anytime",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-500/15 text-[10px] text-violet-400">
                  ✓
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-zinc-600">
          © {new Date().getFullYear()} StudioSpace — secure sign-in, your data stays yours.
        </p>
      </aside>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-md">
          <div className="mb-7 lg:hidden">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 text-sm">
                ▤
              </span>
              StudioSpace
            </Link>
          </div>

          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-400">
            {eyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">{title}</h1>
          <p className="mt-1.5 text-sm text-zinc-400">{subtitle}</p>

          <div className="mt-7 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 shadow-2xl shadow-black/40 backdrop-blur sm:p-6">
            <div className="flex flex-col gap-4">{children}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Skeleton shown while the session resolves (prevents redirect flash). */
function AuthSkeleton() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-20">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-zinc-700 border-t-violet-500" />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Forms                                                                */
/* ------------------------------------------------------------------ */

function SignInFormInner({ googleEnabled }) {
  const router = useRouter()
  const params = useSearchParams()
  const next = safeNext(params.get("next"))
  const { isPending, signedIn } = useAuthRedirect(next)

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [errors, setErrors] = useState({})
  const [pending, setPending] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setErrors({})

    // Same rules as the server gate — fail fast, explain why.
    const check = validateSignIn({ email, password })
    if (!check.ok) {
      setErrors({ [check.field]: check.message })
      toast.error(check.message)
      return
    }

    setPending(true)
    const { error } = await authClient.signIn.email(check.data)
    if (error) {
      const message =
        error.code === "INVALID_EMAIL_OR_PASSWORD"
          ? "Invalid email or password."
          : error.message || "Could not sign in."
      setErrors({ password: message })
      toast.error(message)
      setPending(false)
      return
    }

    // Session cookie is set — mint the HTTPOnly JWT, then continue.
    await mintJwt()
    toast.success(`Welcome back${email ? `, ${check.data.email.split("@")[0]}` : ""}!`)
    router.push(next)
    router.refresh()
  }

  if (isPending || signedIn) return <AuthSkeleton />

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in"
      subtitle="Pick up where you left off — your studios await."
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="you@example.com"
          autoComplete="email"
          error={errors.email}
        />
        <Field
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          placeholder="••••••••"
          autoComplete="current-password"
          error={errors.password}
        />
        <button
          type="submit"
          disabled={pending}
          className="mt-1 h-11 rounded-xl bg-white text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>

      {googleEnabled && <>
        <Divider />
        <GoogleButton next={next} label="Continue with Google" />
      </>}

      <p className="text-center text-sm text-zinc-400">
        No account yet?{" "}
        <Link
          href={`/register?next=${encodeURIComponent(next)}`}
          className="font-medium text-violet-400 transition hover:text-violet-300"
        >
          Create one
        </Link>
      </p>
    </AuthShell>
  )
}

function SignUpFormInner({ googleEnabled }) {
  const router = useRouter()
  const params = useSearchParams()
  const next = safeNext(params.get("next"))
  const { isPending, signedIn } = useAuthRedirect(next)

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [image, setImage] = useState("")
  const [password, setPassword] = useState("")
  const [errors, setErrors] = useState({})
  const [pending, setPending] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setErrors({})

    // name/email/photo/password — same policy the server re-checks.
    const check = validateSignUp({ name, email, image, password })
    if (!check.ok) {
      setErrors({ [check.field]: check.message })
      toast.error(check.message)
      return
    }

    setPending(true)
    const { error } = await authClient.signUp.email(check.data)
    if (error) {
      const message = String(error.code || "").startsWith("USER_ALREADY_EXISTS")
        ? "An account with this email already exists — try signing in."
        : error.message || "Could not create the account."
      setErrors({ email: message })
      toast.error(message)
      setPending(false)
      return
    }

    await mintJwt()
    toast.success("Account created — welcome to StudioSpace! 🎉")
    router.push(next)
    router.refresh()
  }

  if (isPending || signedIn) return <AuthSkeleton />

  return (
    <AuthShell
      eyebrow="New here"
      title="Create account"
      subtitle="Email, password, done — or continue with Google."
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field
          label="Name"
          type="text"
          value={name}
          onChange={setName}
          placeholder="Jane Doe"
          autoComplete="name"
          error={errors.name}
        />
        <Field
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="you@example.com"
          autoComplete="email"
          error={errors.email}
        />
        <Field
          label="Photo URL"
          hint="optional"
          type="url"
          required={false}
          value={image}
          onChange={setImage}
          placeholder="https://example.com/me.jpg"
          autoComplete="photo"
          error={errors.image}
        >
          {image.trim() && !errors.image && (
            <span className="mt-1 flex items-center gap-2 text-xs text-zinc-500">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image}
                alt=""
                className="h-6 w-6 rounded-full border border-zinc-700 object-cover"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = "none"
                }}
              />
              preview
            </span>
          )}
        </Field>
        <div>
          <Field
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            placeholder="At least 6 characters"
            autoComplete="new-password"
            error={errors.password}
          />
          <PasswordChecklist password={password} />
        </div>
        <button
          type="submit"
          disabled={pending}
          className="mt-1 h-11 rounded-xl bg-white text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Creating account…" : "Create account"}
        </button>
      </form>

      {googleEnabled && <>
        <Divider />
        <GoogleButton next={next} label="Continue with Google" />
      </>}

      <p className="text-center text-sm text-zinc-400">
        Already registered?{" "}
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="font-medium text-violet-400 transition hover:text-violet-300"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  )
}

/** Suspense is required: the forms read ?next= via useSearchParams. */
export function SignInForm({ googleEnabled = false }) {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <SignInFormInner googleEnabled={googleEnabled} />
    </Suspense>
  )
}

export function SignUpForm({ googleEnabled = false }) {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <SignUpFormInner googleEnabled={googleEnabled} />
    </Suspense>
  )
}
