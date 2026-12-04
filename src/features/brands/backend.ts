"use server"

import { revalidatePath } from "next/cache"
import {
  ensureDB,
  refreshStorefront,
  toObjectId,
  slugify,
  type LeanBrand,
  type PaginatedResult,
} from "@/features/admin/actions-shared"
import { Brand, Product } from "@/shared/mongodb/models"

/** Every brand, in display order. Used by the product form's brand picker. */
export async function getBrands(): Promise<LeanBrand[]> {
  await ensureDB()
  return Brand.find()
    .sort({ sortOrder: 1 })
    .populate("logo", "url")
    .lean() as unknown as LeanBrand[]
}

export async function getBrandsPaginated(
  page = 1,
  limit = 20,
  search = "",
): Promise<PaginatedResult<LeanBrand>> {
  await ensureDB()

  const query: Record<string, unknown> = {}
  if (search) query.name = { $regex: search, $options: "i" }

  const skip = (page - 1) * limit

  const [docs, totalDocs] = await Promise.all([
    Brand.find(query)
      .sort({ sortOrder: 1 })
      .skip(skip)
      .limit(limit)
      .populate("logo", "url")
      .lean(),
    Brand.countDocuments(query),
  ])

  return {
    docs: docs as unknown as LeanBrand[],
    totalDocs,
    totalPages: Math.ceil(totalDocs / limit),
    page,
  }
}

export async function getBrand(id: string): Promise<LeanBrand | null> {
  await ensureDB()
  return Brand.findById(id).populate("logo", "url").lean() as unknown as LeanBrand | null
}

export async function createBrand(data: Record<string, unknown>) {
  await ensureDB()
  const name = String(data.name ?? "").trim()
  if (!name) throw new Error("Brand name is required.")

  const brand = await Brand.create({
    name,
    slug: data.slug ? String(data.slug) : slugify(name),
    logo: data.logo ? toObjectId(String(data.logo)) : undefined,
    description: data.description ? String(data.description) : undefined,
    sortOrder: Number(data.sortOrder) || 0,
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
  })

  revalidatePath("/manage/brands")
  refreshStorefront()
  return brand
}

export async function updateBrand(id: string, data: Record<string, unknown>) {
  await ensureDB()

  const updateData: Record<string, unknown> = {
    name: data.name ? String(data.name).trim() : undefined,
    slug: data.slug ? String(data.slug) : undefined,
    logo: data.logo ? toObjectId(String(data.logo)) : data.logo === "" ? null : undefined,
    description: data.description !== undefined ? String(data.description) : undefined,
    sortOrder: data.sortOrder !== undefined ? Number(data.sortOrder) || 0 : undefined,
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : undefined,
  }
  Object.keys(updateData).forEach((key) => {
    if (updateData[key] === undefined) delete updateData[key]
  })

  const brand = await Brand.findByIdAndUpdate(id, updateData, { new: true })
  revalidatePath("/manage/brands")
  refreshStorefront()
  return brand
}

export async function deleteBrand(id: string) {
  await ensureDB()
  // Products keep working: they simply lose the brand link.
  await Product.updateMany({ brand: toObjectId(id) }, { $unset: { brand: 1 } })
  await Brand.findByIdAndDelete(id)
  revalidatePath("/manage/brands")
  refreshStorefront()
}
