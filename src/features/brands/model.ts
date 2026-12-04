import mongoose, { Document, Schema } from 'mongoose'
import { resolveModel } from '@/shared/mongodb/model-cache'

/** A product brand: name, URL slug and an optional logo. */
export interface IBrand extends Document {
  name: string
  slug: string
  /** Logo image shown on cards, the product page and the brand filter. */
  logo?: mongoose.Types.ObjectId
  description?: string
  sortOrder: number
  /** Hidden brands stay on products but drop out of the storefront filter. */
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

const BrandSchema = new Schema<IBrand>({
  name: { type: String, required: true, unique: true, index: true },
  slug: { type: String, required: true, unique: true, index: true },
  logo: { type: Schema.Types.ObjectId, ref: 'Media' },
  description: { type: String },
  sortOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true, index: true },
}, {
  timestamps: true,
})

BrandSchema.index({ sortOrder: 1 })

export const Brand = resolveModel('Brand', BrandSchema, 'brands')
