import Link from "next/link"
import { createBrand } from "@/features/brands/backend"
import { ImageUploadField } from "@/features/media/ImageUploadField"
import { redirect } from "next/navigation"
import "@/shared/styles/global.css"
import "@/features/admin/admin.css"

export default async function AdminNewBrandPage() {
  return <NewBrandForm />
}

async function NewBrandForm() {
  async function handleSubmit(formData: FormData) {
    "use server"
    await createBrand({
      name: formData.get("name") as string,
      slug: (formData.get("slug") as string) || undefined,
      logo: (formData.get("logo") as string) || "",
      description: (formData.get("description") as string) || undefined,
      sortOrder: Number(formData.get("sortOrder")) || 0,
      isActive: formData.get("isActive") !== null,
    })
    redirect("/manage/brands")
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <ol className="admin-crumbs">
          <li>
            <Link href="/manage/dashboard">ADMIN</Link>
          </li>
          <li>
            <Link href="/manage/brands">BRANDS</Link>
          </li>
          <li aria-current="page">NEW</li>
        </ol>

        <div className="admin-header-row">
          <div>
            <div className="admin-page-index">[ 09 / NEW BRAND · ブランド登録 ]</div>
            <h1 className="admin-page-title">NEW BRAND</h1>
            <p className="admin-page-subtitle">
              Add a label, upload its logo, and make it available for products and the brand filter.
            </p>
          </div>
        </div>
      </header>

      <form action={handleSubmit} className="admin-form" noValidate>
        <section className="admin-form-section">
          <h2 className="admin-form-section-title">Brand Details</h2>

          <div className="admin-field">
            <label htmlFor="name" className="admin-field-label">Name *</label>
            <input id="name" name="name" type="text" required className="admin-field-input" placeholder="e.g. adidas, PUMA, The North Face" />
          </div>

          <div className="admin-field">
            <label htmlFor="slug" className="admin-field-label">Slug</label>
            <input id="slug" name="slug" type="text" className="admin-field-input" placeholder="auto-generated from name" />
          </div>

          <ImageUploadField
            name="logo"
            label="Brand Logo"
            hint="A transparent PNG or SVG works best. Logos are shown on product cards, product pages and the brand filter."
          />

          <div className="admin-field">
            <label htmlFor="description" className="admin-field-label">Description</label>
            <textarea id="description" name="description" className="admin-field-input" rows={3} placeholder="Optional short description" />
          </div>

          <div className="admin-field-row">
            <div className="admin-field">
              <label htmlFor="sortOrder" className="admin-field-label">Sort Order</label>
              <input id="sortOrder" name="sortOrder" type="number" min="0" step="1" defaultValue={0} className="admin-field-input" />
            </div>
          </div>

          <div className="admin-field" style={{ flexDirection: "row", alignItems: "center", gap: "0.75rem" }}>
            <input
              id="isActive"
              name="isActive"
              type="checkbox"
              defaultChecked
              style={{ width: "1.25rem", height: "1.25rem", accentColor: "#ffffff" }}
            />
            <label htmlFor="isActive" className="admin-field-label" style={{ margin: 0, fontSize: "0.75rem", color: "#ffffff" }}>
              Show in the storefront brand filter
            </label>
          </div>
        </section>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
          <Link href="/manage/brands" className="admin-btn admin-btn-secondary">
            Cancel
          </Link>
          <button type="submit" className="admin-btn admin-btn-primary">
            Create Brand
          </button>
        </div>
      </form>
    </div>
  )
}
