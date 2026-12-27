"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import DeleteStudioModal from "@/components/DeleteStudioModal"
import {
  STUDIO_CATEGORIES,
  COMMON_AMENITIES,
  MAX_IMAGE_SIZE_BYTES,
  ACCEPTED_IMAGE_TYPES,
  validateStudioForm,
} from "@/lib/studio-validation"

/**
 * Helper to retry once after refreshing the HTTPOnly JWT cookie when a
 * valid BetterAuth session is still active.
 */
async function fetchWithJwtRetry(url, options) {
  let res = await fetch(url, options)
  if (res.status === 401) {
    const refreshed = await fetch("/api/token", { method: "POST" }).then(
      (r) => r.ok,
    )
    if (refreshed) {
      res = await fetch(url, options)
    }
  }
  return res
}

function FieldShell({ label, hint, error, children }) {
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <label className="font-medium text-zinc-200">{label}</label>
        {hint && <span className="text-xs text-zinc-500">{hint}</span>}
      </div>
      {children}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  )
}

function inputClass(hasError) {
  return `h-11 w-full rounded-xl border bg-zinc-950/70 px-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition focus:outline-none focus:ring-2 ${
    hasError
      ? "border-red-700 focus:border-red-600 focus:ring-red-600/30"
      : "border-zinc-700 focus:border-violet-500 focus:ring-violet-500/25"
  }`
}

/**
 * Reusable create / edit studio form.
 * Host identity is displayed from the authenticated session (read-only)
 * and enforced strictly on the Express backend via JWT -> MongoDB.
 */
export default function StudioForm({
  mode = "create",
  initialStudio = null,
  host,
}) {
  const router = useRouter()
  const fileInputRef = useRef(null)
  const isEdit = mode === "edit" && Boolean(initialStudio)

  const [title, setTitle] = useState(initialStudio?.name ?? "")
  const [category, setCategory] = useState(initialStudio?.type ?? "Recording")
  const [hourlyRate, setHourlyRate] = useState(
    initialStudio?.pricePerHour !== undefined
      ? String(initialStudio.pricePerHour)
      : "",
  )
  const [securityDeposit, setSecurityDeposit] = useState(
    initialStudio?.securityDeposit !== undefined
      ? String(initialStudio.securityDeposit)
      : "0",
  )
  const [maxCapacity, setMaxCapacity] = useState(
    initialStudio?.maxCapacity !== undefined
      ? String(initialStudio.maxCapacity)
      : "4",
  )
  const [location, setLocation] = useState(initialStudio?.location ?? "")
  const [imageUrl, setImageUrl] = useState(initialStudio?.imageUrl ?? "")
  const [showUrlFallback, setShowUrlFallback] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [dragActive, setDragActive] = useState(false)

  const [amenities, setAmenities] = useState(
    Array.isArray(initialStudio?.amenities) ? initialStudio.amenities : [],
  )
  const [amenityInput, setAmenityInput] = useState("")
  const [overview, setOverview] = useState(initialStudio?.description ?? "")
  const [openHour, setOpenHour] = useState(
    initialStudio?.openHour !== undefined ? String(initialStudio.openHour) : "8",
  )
  const [closeHour, setCloseHour] = useState(
    initialStudio?.closeHour !== undefined
      ? String(initialStudio.closeHour)
      : "22",
  )

  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function clearError(field) {
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function addAmenity(rawValue) {
    const trimmed = String(rawValue || "").trim()
    if (!trimmed) return
    if (trimmed.length > 60) {
      toast.error("Each amenity must be 60 characters or fewer.")
      return
    }
    const exists = amenities.some(
      (item) => item.toLowerCase() === trimmed.toLowerCase(),
    )
    if (exists) {
      setAmenityInput("")
      return
    }
    if (amenities.length >= 30) {
      toast.error("You can add up to 30 amenities.")
      return
    }
    setAmenities((prev) => [...prev, trimmed])
    setAmenityInput("")
    clearError("amenities")
  }

  function removeAmenity(target) {
    setAmenities((prev) => prev.filter((item) => item !== target))
  }

  async function uploadImageFile(file) {
    if (!file) return
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      const msg = "Only JPEG, PNG, WebP, or GIF images are supported."
      setErrors((prev) => ({ ...prev, imageUrl: msg }))
      toast.error(msg)
      return
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      const msg = "Image must be smaller than 10 MB."
      setErrors((prev) => ({ ...prev, imageUrl: msg }))
      toast.error(msg)
      return
    }

    setUploading(true)
    clearError("imageUrl")
    try {
      const formData = new FormData()
      formData.append("image", file)
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      })
      const data = await res.json().catch(() => ({}))

      if (res.status === 401) {
        toast.error("Session expired. Please sign in again.")
        router.push(
          `/login?next=${encodeURIComponent(
            isEdit ? `/studios/edit/${initialStudio.id}` : "/add-studio",
          )}`,
        )
        return
      }

      if (!res.ok || !data?.url) {
        const msg = data?.message || "Failed to upload image to ImgBB."
        setErrors((prev) => ({ ...prev, imageUrl: msg }))
        toast.error(msg)
        return
      }

      setImageUrl(data.url)
      toast.success("Image uploaded to ImgBB!")
    } catch {
      const msg = "Network error while uploading image."
      setErrors((prev) => ({ ...prev, imageUrl: msg }))
      toast.error(msg)
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (uploading) {
      toast.error("Please wait for the image upload to finish.")
      return
    }

    const check = validateStudioForm(
      {
        title,
        category,
        hourlyRate,
        securityDeposit,
        maxCapacity,
        location,
        imageUrl,
        amenities,
        overview,
        openHour,
        closeHour,
      },
      { requireImage: !isEdit || !initialStudio?.imageUrl },
    )

    if (!check.ok) {
      setErrors(check.errors)
      toast.error(check.message)
      return
    }

    setErrors({})
    setSubmitting(true)

    try {
      const endpoint = isEdit
        ? `/api/studios/${encodeURIComponent(initialStudio.id)}`
        : "/api/studios"
      const method = isEdit ? "PUT" : "POST"

      const res = await fetchWithJwtRetry(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(check.data),
      })

      if (res.status === 401) {
        toast.error("Please sign in to save your studio.")
        router.push(
          `/login?next=${encodeURIComponent(
            isEdit ? `/studios/edit/${initialStudio.id}` : "/add-studio",
          )}`,
        )
        return
      }

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.message || "Could not save studio.")
        return
      }

      toast.success(
        isEdit
          ? "Studio updated successfully!"
          : "Studio published successfully!",
      )
      router.push("/my-listings")
      router.refresh()
    } catch {
      toast.error("Network error — please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!isEdit) return
    setDeleting(true)
    try {
      const res = await fetchWithJwtRetry(
        `/api/studios/${encodeURIComponent(initialStudio.id)}`,
        { method: "DELETE" },
      )
      if (res.status === 401) {
        toast.error("Session expired. Please sign in again.")
        router.push(
          `/login?next=${encodeURIComponent(`/studios/edit/${initialStudio.id}`)}`,
        )
        return
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.message || "Could not delete studio.")
        return
      }

      setDeleteOpen(false)
      toast.success("Studio deleted successfully.")
      router.push("/my-listings")
      router.refresh()
    } catch {
      toast.error("Network error while deleting studio.")
    } finally {
      setDeleting(false)
    }
  }

  const hostName = host?.name || initialStudio?.hostName || "Authenticated user"
  const hostEmail = host?.email || initialStudio?.hostEmail || ""

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
        {/* Basic Info */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Studio basics</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Give creators a clear title, category, pricing, and capacity.
          </p>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FieldShell
                label="Studio title"
                hint={`${title.trim().length}/100`}
                error={errors.title}
              >
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value)
                    clearError("title")
                  }}
                  placeholder="e.g. Skyline Vocal & Mixing Suite"
                  maxLength={100}
                  className={inputClass(Boolean(errors.title))}
                />
              </FieldShell>
            </div>

            <FieldShell label="Category" error={errors.category}>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value)
                  clearError("category")
                }}
                className={inputClass(Boolean(errors.category))}
              >
                {STUDIO_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </FieldShell>

            <FieldShell
              label="Max capacity"
              hint="People"
              error={errors.maxCapacity}
            >
              <input
                type="number"
                min="1"
                max="1000"
                step="1"
                value={maxCapacity}
                onChange={(e) => {
                  setMaxCapacity(e.target.value)
                  clearError("maxCapacity")
                }}
                placeholder="6"
                className={inputClass(Boolean(errors.maxCapacity))}
              />
            </FieldShell>

            <FieldShell
              label="Hourly rate (USD)"
              hint="$/hour"
              error={errors.hourlyRate}
            >
              <input
                type="number"
                min="1"
                max="100000"
                step="1"
                value={hourlyRate}
                onChange={(e) => {
                  setHourlyRate(e.target.value)
                  clearError("hourlyRate")
                }}
                placeholder="75"
                className={inputClass(Boolean(errors.hourlyRate))}
              />
            </FieldShell>

            <FieldShell
              label="Security deposit (USD)"
              hint="0 if none"
              error={errors.securityDeposit}
            >
              <input
                type="number"
                min="0"
                max="100000"
                step="1"
                value={securityDeposit}
                onChange={(e) => {
                  setSecurityDeposit(e.target.value)
                  clearError("securityDeposit")
                }}
                placeholder="100"
                className={inputClass(Boolean(errors.securityDeposit))}
              />
            </FieldShell>

            <div className="sm:col-span-2">
              <FieldShell
                label="Location / address"
                error={errors.location}
              >
                <input
                  type="text"
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value)
                    clearError("location")
                  }}
                  placeholder="e.g. 42 Mercer St, Suite 4B, Downtown"
                  maxLength={200}
                  className={inputClass(Boolean(errors.location))}
                />
              </FieldShell>
            </div>

            <FieldShell
              label="Opening hour"
              hint="24h format (0–23)"
              error={errors.openHour}
            >
              <input
                type="number"
                min="0"
                max="23"
                step="1"
                value={openHour}
                onChange={(e) => {
                  setOpenHour(e.target.value)
                  clearError("openHour")
                }}
                className={inputClass(Boolean(errors.openHour))}
              />
            </FieldShell>

            <FieldShell
              label="Closing hour"
              hint="24h format (1–24)"
              error={errors.closeHour}
            >
              <input
                type="number"
                min="1"
                max="24"
                step="1"
                value={closeHour}
                onChange={(e) => {
                  setCloseHour(e.target.value)
                  clearError("closeHour")
                }}
                className={inputClass(Boolean(errors.closeHour))}
              />
            </FieldShell>
          </div>
        </section>

        {/* Image Upload (ImgBB) */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-white">Studio cover image</h2>
              <p className="mt-1 text-sm text-zinc-400">
                Upload a high-resolution photo through ImgBB (JPEG, PNG, WebP, or GIF, up to 10 MB).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowUrlFallback((v) => !v)}
              className="text-xs font-medium text-violet-400 hover:text-violet-300"
            >
              {showUrlFallback ? "Hide URL input" : "Or paste image URL"}
            </button>
          </div>

          <div className="mt-4">
            {imageUrl ? (
              <div className="relative overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt={title || "Studio preview"}
                  className="h-60 w-full object-cover sm:h-72"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-zinc-900/90 px-4 py-3 text-xs">
                  <span className="max-w-md truncate text-zinc-400">{imageUrl}</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-md border border-zinc-700 px-3 py-1.5 font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                    >
                      {uploading ? "Uploading…" : "Replace"}
                    </button>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => setImageUrl("")}
                      className="rounded-md border border-red-900/70 px-3 py-1.5 font-medium text-red-400 hover:bg-red-950/40 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragActive(true)
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragActive(false)
                  const file = e.dataTransfer.files?.[0]
                  if (file) uploadImageFile(file)
                }}
                className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition ${
                  dragActive
                    ? "border-violet-500 bg-violet-500/10"
                    : errors.imageUrl
                      ? "border-red-700/80 bg-red-950/15"
                      : "border-zinc-700 bg-zinc-950/50 hover:border-zinc-500"
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <span className="text-3xl">{uploading ? "⏳" : "📸"}</span>
                <span className="mt-3 text-sm font-medium text-zinc-200">
                  {uploading
                    ? "Uploading to ImgBB…"
                    : "Click to upload or drag & drop an image"}
                </span>
                <span className="mt-1 text-xs text-zinc-500">
                  Hosted automatically via ImgBB
                </span>
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) uploadImageFile(file)
              }}
            />

            {showUrlFallback && (
              <div className="mt-3">
                <FieldShell
                  label="Direct image URL"
                  hint="https://..."
                  error={null}
                >
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => {
                      setImageUrl(e.target.value)
                      clearError("imageUrl")
                    }}
                    placeholder="https://i.ibb.co/..."
                    className={inputClass(Boolean(errors.imageUrl))}
                  />
                </FieldShell>
              </div>
            )}

            {errors.imageUrl && (
              <p className="mt-2 text-xs text-red-400">{errors.imageUrl}</p>
            )}
          </div>
        </section>

        {/* Amenities */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Amenities</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Select from common amenities or add custom equipment and features.
          </p>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={amenityInput}
              onChange={(e) => setAmenityInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  addAmenity(amenityInput)
                }
              }}
              placeholder="Type an amenity (e.g. Neumann U87) and press Enter"
              maxLength={60}
              className={inputClass(Boolean(errors.amenities))}
            />
            <button
              type="button"
              onClick={() => addAmenity(amenityInput)}
              className="h-11 shrink-0 rounded-xl border border-zinc-700 bg-zinc-800 px-5 text-sm font-medium text-white transition hover:bg-zinc-700"
            >
              Add
            </button>
          </div>

          {amenities.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {amenities.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/40 bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-200"
                >
                  {item}
                  <button
                    type="button"
                    onClick={() => removeAmenity(item)}
                    aria-label={`Remove ${item}`}
                    className="rounded-full text-violet-300 hover:text-white"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="mt-4">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
              Quick add
            </p>
            <div className="flex flex-wrap gap-2">
              {COMMON_AMENITIES.map((item) => {
                const selected = amenities.some(
                  (a) => a.toLowerCase() === item.toLowerCase(),
                )
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() =>
                      selected ? removeAmenity(item) : addAmenity(item)
                    }
                    className={`rounded-full border px-3 py-1 text-xs transition ${
                      selected
                        ? "border-white bg-white font-medium text-zinc-950"
                        : "border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    {selected ? `✓ ${item}` : `+ ${item}`}
                  </button>
                )
              })}
            </div>
          </div>

          {errors.amenities && (
            <p className="mt-3 text-xs text-red-400">{errors.amenities}</p>
          )}
        </section>

        {/* Detailed Overview */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6">
          <FieldShell
            label="Detailed overview"
            hint={`${overview.trim().length}/3000`}
            error={errors.overview}
          >
            <textarea
              rows={5}
              value={overview}
              onChange={(e) => {
                setOverview(e.target.value)
                clearError("overview")
              }}
              maxLength={3000}
              placeholder="Describe the space layout, acoustics, gear, lighting, parking, house rules, and what makes your studio ideal for bookings."
              className={`w-full rounded-xl border bg-zinc-950/70 p-3.5 text-sm leading-6 text-zinc-100 placeholder:text-zinc-600 transition focus:outline-none focus:ring-2 ${
                errors.overview
                  ? "border-red-700 focus:border-red-600 focus:ring-red-600/30"
                  : "border-zinc-700 focus:border-violet-500 focus:ring-violet-500/25"
              }`}
            />
          </FieldShell>
        </section>

        {/* Authenticated Host (read-only) */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-400">
                Host details
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                Automatically attached from your authenticated session and enforced by the backend JWT check.
              </p>
            </div>
            <span className="rounded-full border border-emerald-800/70 bg-emerald-950/50 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              Verified session
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5">
              <div className="text-xs text-zinc-500">Host name</div>
              <div className="mt-0.5 text-sm font-medium text-zinc-100">
                {hostName}
              </div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5">
              <div className="text-xs text-zinc-500">Host email</div>
              <div className="mt-0.5 truncate text-sm font-medium text-zinc-100">
                {hostEmail}
              </div>
            </div>
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div>
            {isEdit && (
              <button
                type="button"
                disabled={submitting || deleting}
                onClick={() => setDeleteOpen(true)}
                className="h-11 rounded-xl border border-red-900/70 bg-red-950/30 px-5 text-sm font-medium text-red-400 transition hover:bg-red-950/60 disabled:opacity-50"
              >
                Delete studio
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Link
              href={isEdit ? "/my-listings" : "/studios"}
              className="inline-flex h-11 items-center rounded-xl border border-zinc-700 px-5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-900"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="h-11 rounded-xl bg-white px-6 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? isEdit
                  ? "Saving changes…"
                  : "Publishing…"
                : isEdit
                  ? "Save changes"
                  : "Publish studio"}
            </button>
          </div>
        </div>
      </form>

      <DeleteStudioModal
        open={deleteOpen}
        studioTitle={initialStudio?.name}
        deleting={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </>
  )
}
