/**
 * Shared studio constants and client-side validation helpers.
 * Mirrors server/controllers/studios.controller.js rules so UI feedback
 * matches backend errors immediately.
 */

export const STUDIO_CATEGORIES = [
  "Recording",
  "Photo",
  "Film",
  "Podcast",
  "Dance",
  "Rehearsal",
]

export const COMMON_AMENITIES = [
  "Wi-Fi",
  "Air conditioning",
  "Parking",
  "Soundproofing",
  "Acoustic panels",
  "Natural daylight",
  "Green screen",
  "Cyclorama wall",
  "Lighting kit",
  "Client lounge",
  "Coffee bar",
  "Restroom",
  "Engineer on call",
  "24/7 access",
  "Backline included",
  "Sprung floor",
]

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024

export const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]

const HTTP_URL_RE = /^https?:\/\/[^\s/$.?#][^\s]*$/i

export function validateStudioForm(values, { requireImage = true } = {}) {
  const errors = {}

  const title = typeof values.title === "string" ? values.title.trim() : ""
  if (title.length < 3 || title.length > 100) {
    errors.title = "Title must be between 3 and 100 characters."
  }

  const category = typeof values.category === "string" ? values.category.trim() : ""
  if (!STUDIO_CATEGORIES.includes(category)) {
    errors.category = "Select a valid studio category."
  }

  const hourlyRate = Number(values.hourlyRate)
  if (
    values.hourlyRate === "" ||
    values.hourlyRate === null ||
    !Number.isFinite(hourlyRate) ||
    hourlyRate < 1 ||
    hourlyRate > 100000
  ) {
    errors.hourlyRate = "Enter an hourly rate between 1 and 100,000."
  }

  const securityDeposit = Number(values.securityDeposit)
  if (
    values.securityDeposit === "" ||
    values.securityDeposit === null ||
    !Number.isFinite(securityDeposit) ||
    securityDeposit < 0 ||
    securityDeposit > 100000
  ) {
    errors.securityDeposit = "Enter a security deposit between 0 and 100,000."
  }

  const maxCapacity = Number(values.maxCapacity)
  if (
    values.maxCapacity === "" ||
    values.maxCapacity === null ||
    !Number.isInteger(maxCapacity) ||
    maxCapacity < 1 ||
    maxCapacity > 1000
  ) {
    errors.maxCapacity = "Enter a whole number between 1 and 1,000."
  }

  const location = typeof values.location === "string" ? values.location.trim() : ""
  if (location.length < 3 || location.length > 200) {
    errors.location = "Location/address must be between 3 and 200 characters."
  }

  const imageUrl = typeof values.imageUrl === "string" ? values.imageUrl.trim() : ""
  if (!imageUrl) {
    if (requireImage) {
      errors.imageUrl = "Please upload a studio image via ImgBB."
    }
  } else if (!HTTP_URL_RE.test(imageUrl) || imageUrl.length > 1000) {
    errors.imageUrl = "Image URL must be a valid http(s) URL."
  }

  const amenities = Array.isArray(values.amenities)
    ? values.amenities.map((a) => String(a).trim()).filter(Boolean)
    : []
  if (amenities.length === 0) {
    errors.amenities = "Add at least one amenity."
  } else if (amenities.length > 30) {
    errors.amenities = "Please limit amenities to 30 items."
  }

  const overview = typeof values.overview === "string" ? values.overview.trim() : ""
  if (overview.length < 10 || overview.length > 3000) {
    errors.overview = "Detailed overview must be between 10 and 3,000 characters."
  }

  const openHour = Number(values.openHour)
  const closeHour = Number(values.closeHour)
  if (!Number.isInteger(openHour) || openHour < 0 || openHour > 23) {
    errors.openHour = "Opening hour must be between 0 and 23."
  }
  if (!Number.isInteger(closeHour) || closeHour < 1 || closeHour > 24) {
    errors.closeHour = "Closing hour must be between 1 and 24."
  } else if (Number.isInteger(openHour) && closeHour <= openHour) {
    errors.closeHour = "Closing hour must be later than opening hour."
  }

  if (Object.keys(errors).length > 0) {
    const firstMessage = Object.values(errors)[0]
    return { ok: false, errors, message: firstMessage }
  }

  return {
    ok: true,
    data: {
      title,
      category,
      hourlyRate,
      securityDeposit,
      maxCapacity,
      location,
      ...(imageUrl ? { imageUrl } : {}),
      amenities,
      overview,
      openHour,
      closeHour,
    },
  }
}
