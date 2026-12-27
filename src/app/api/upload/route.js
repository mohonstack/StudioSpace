/**
 * ImgBB image upload proxy (authenticated).
 *
 * Keeps IMGBB_API_KEY off the browser and rejects anonymous uploads.
 * Accepts multipart/form-data with a single `image` file field.
 */
import { NextResponse } from "next/server"
import { getSessionUser } from "@/lib/require-user"

const MAX_BYTES = 10 * 1024 * 1024 // 10 MB
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
])

export async function POST(request) {
  const user = await getSessionUser()
  if (!user) {
    return NextResponse.json(
      { success: false, message: "You must be signed in to upload images." },
      { status: 401 },
    )
  }

  const apiKey =
    process.env.IMGBB_API_KEY || process.env.NEXT_PUBLIC_IMGBB_API_KEY
  if (!apiKey || !apiKey.trim()) {
    return NextResponse.json(
      {
        success: false,
        message:
          "ImgBB upload is not configured. Add IMGBB_API_KEY to .env.local and restart the server.",
      },
      { status: 503 },
    )
  }

  let formData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid upload payload." },
      { status: 400 },
    )
  }

  const file = formData.get("image")
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
    return NextResponse.json(
      { success: false, message: "Please select an image file to upload." },
      { status: 400 },
    )
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      {
        success: false,
        message: "Only JPEG, PNG, WebP, or GIF images are supported.",
      },
      { status: 400 },
    )
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { success: false, message: "Image must be smaller than 10 MB." },
      { status: 400 },
    )
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const base64 = buffer.toString("base64")

    const body = new URLSearchParams()
    body.set("image", base64)
    if (file.name) {
      body.set("name", file.name.replace(/\.[^.]+$/, "").slice(0, 60))
    }

    const imgbbRes = await fetch(
      `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey.trim())}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      },
    )

    const payload = await imgbbRes.json().catch(() => null)
    const imageUrl = payload?.data?.display_url || payload?.data?.url

    if (!imgbbRes.ok || !payload?.success || !imageUrl) {
      const msg =
        payload?.error?.message ||
        "ImgBB rejected the image upload. Check your IMGBB_API_KEY and try again."
      return NextResponse.json({ success: false, message: msg }, { status: 502 })
    }

    return NextResponse.json({
      success: true,
      url: imageUrl,
      deleteUrl: payload.data.delete_url || null,
    })
  } catch (err) {
    console.error("ImgBB upload failed:", err)
    return NextResponse.json(
      { success: false, message: "Could not reach ImgBB. Please try again." },
      { status: 502 },
    )
  }
}
