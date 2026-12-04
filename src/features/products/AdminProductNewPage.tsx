import Link from "next/link"
import { getCategories } from "@/features/categories/backend"
import { getColors } from "@/features/colors/backend"
import { getBrands } from "@/features/brands/backend"
import { createProduct } from "@/features/products/backend"
import { ProductForm } from "@/features/products/ProductForm"
import { redirect } from "next/navigation"
import "@/shared/styles/global.css"
import "@/features/admin/admin.css"

export default async function AdminNewProductPage() {
  const [categories, colors, brands] = await Promise.all([getCategories(), getColors(), getBrands()])

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <ol className="admin-crumbs">
          <li>
            <Link href="/manage/dashboard">ADMIN</Link>
          </li>
          <li>
            <Link href="/manage/products">PRODUCTS</Link>
          </li>
          <li aria-current="page">NEW</li>
        </ol>

        <div className="admin-header-row">
          <div>
            <div className="admin-page-index">[ 02 / NEW PIECE · 新作登録 ]</div>
            <h1 className="admin-page-title">NEW PRODUCT</h1>
            <p className="admin-page-subtitle">
              Add a new apparel piece to the catalog, link colorways, and assign sizing inventory.
            </p>
          </div>
        </div>
      </header>

      <NewProductForm
        categories={categories.map((category) => ({ id: String(category._id), name: category.name }))}
        colors={colors.map((color) => ({ id: String(color._id), name: color.name, hex: color.hex }))}
        brands={brands.map((brand) => ({ id: String(brand._id), name: brand.name }))}
      />
    </div>
  )
}

async function NewProductForm({ categories, colors, brands }: { categories: Array<{ id: string; name: string }>; colors: Array<{ id: string; name: string; hex: string }>; brands: Array<{ id: string; name: string }> }) {
  async function handleSubmit(formData: Record<string, unknown>) {
    "use server"
    const product = await createProduct({
      ...formData,
      category: formData.category as string,
      price: Number(formData.price),
      compareAt: formData.compareAt ? Number(formData.compareAt) : null,
      brand: formData.brand as string,
      colors: formData.colors as string[],
      active: Boolean(formData.active),
      sortOrder: Number(formData.sortOrder) || 0,
    })
    redirect(`/manage/products/${product.id}/edit`)
  }

  return <ProductForm categories={categories} colors={colors} brands={brands} onSubmit={handleSubmit} isNew />
}
