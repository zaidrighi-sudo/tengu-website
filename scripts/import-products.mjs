#!/usr/bin/env node
/**
 * Import the products built from the images in public/store/imports.
 *
 * Idempotent: rerunning updates the same slugs, media and categories instead of
 * creating duplicates. Product photos are already normalised to 1000x1250 JPG.
 *
 * Usage: node --env-file=.env scripts/import-products.mjs
 */
import fs from 'fs'
import path from 'path'
import mongoose from 'mongoose'

const ROOT = path.resolve(import.meta.dirname, '..')
const IMPORTS = path.join(ROOT, 'public', 'store', 'imports')

/** Extra colors these products need (the rest already exist). */
const NEW_COLORS = [
  { name: 'Brown', hex: '#4A342A', sortOrder: 11 },
  { name: 'Burgundy', hex: '#6E1F2A', sortOrder: 12 },
]

const CATEGORIES = [
  {
    name: 'Hoodies',
    slug: 'hoodies',
    sortOrder: 1,
    tileAlt: 'Heavyweight fleece, cut boxy',
    tile: ['everyday-hoodie', 'Deep Indigo'],
    tileHover: ['everyday-hoodie', 'Brown'],
  },
  {
    name: 'Joggers',
    slug: 'joggers',
    sortOrder: 2,
    tileAlt: 'Cut for movement',
    tile: ['ridge-jogger', 'Washed Black'],
    tileHover: ['ridge-jogger', 'Concrete Grey'],
  },
  {
    name: 'Sneakers',
    slug: 'sneakers',
    sortOrder: 3,
    tileAlt: 'Low-profile suede, chunky sole',
    tile: ['suede-xl', 'Washed Black'],
    tileHover: ['suede-xl', 'Concrete Grey'],
  },
]

const APPAREL = ['S', 'M', 'L', 'XL', 'XXL']
const SHOE = ['39', '40', '41', '42', '43', '44', '45']

/**
 * One entry per product. Every colorway points at a prepared image; stock is
 * listed in the same order as the product's sizes.
 */
const PRODUCTS = [
  {
    slug: 'everyday-hoodie',
    name: 'Everyday Hoodie',
    categorySlug: 'hoodies',
    price: 8900,
    compareAt: 9900,
    fit: 'Oversized',
    status: 'sale',
    sizes: APPAREL,
    colorways: [
      { color: 'Deep Indigo', file: 'hoodie-navy.jpg', stock: [8, 10, 9, 6, 3] },
      { color: 'Brown', file: 'hoodie-brown.jpg', stock: [6, 8, 7, 4, 2] },
      { color: 'Olive', file: 'hoodie-olive.jpg', stock: [7, 9, 8, 5, 2] },
    ],
  },
  {
    slug: 'ridge-jogger',
    name: 'Ridge Jogger',
    categorySlug: 'joggers',
    price: 6900,
    fit: 'Relaxed',
    status: 'new',
    sizes: APPAREL,
    colorways: [
      { color: 'Washed Black', file: 'jogger-black.jpg', stock: [6, 8, 7, 5, 2] },
      { color: 'Concrete Grey', file: 'jogger-grey.jpg', stock: [5, 7, 6, 4, 2] },
      { color: 'Deep Indigo', file: 'jogger-blue.jpg', stock: [4, 6, 5, 3, 1] },
    ],
  },
  {
    slug: 'china-track-jacket',
    name: 'China Track Jacket',
    categorySlug: 'jackets',
    price: 12900,
    compareAt: 14900,
    fit: 'Regular',
    status: 'sale',
    sizes: APPAREL,
    colorways: [
      { color: 'Washed Black', file: 'adidas-china-jacket-black.jpg', stock: [4, 6, 5, 3, 1] },
      { color: 'Deep Indigo', file: 'adidas-china-jacket-navy.jpg', stock: [3, 5, 4, 2, 1] },
      { color: 'Burgundy', file: 'adidas-china-jacket-burgundy.jpg', stock: [3, 4, 4, 2, 0] },
      { color: 'Bone', file: 'adidas-china-jacket-beige.jpg', stock: [5, 6, 5, 3, 2] },
    ],
  },
  {
    slug: 'suede-xl',
    name: 'Suede XL',
    categorySlug: 'sneakers',
    price: 9900,
    fit: 'Regular',
    status: 'new',
    sizes: SHOE,
    colorways: [
      { color: 'Washed Black', file: 'puma-suede-black.jpg', stock: [3, 4, 5, 6, 4, 3, 2] },
      { color: 'Brown', file: 'puma-suede-brown.jpg', stock: [2, 3, 4, 5, 4, 2, 1] },
      { color: 'Concrete Grey', file: 'puma-suede-grey.jpg', stock: [3, 4, 4, 5, 3, 2, 1] },
      { color: 'Deep Indigo', file: 'puma-suede-navy.jpg', stock: [2, 3, 4, 4, 3, 2, 1] },
      { color: 'Burgundy', file: 'puma-suede-burgundy.jpg', stock: [1, 2, 3, 4, 3, 2, 1] },
    ],
  },
]

const now = () => new Date()
const slugify = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

async function main() {
  if (!process.env.DATABASE_URI) throw new Error('DATABASE_URI is not set')
  await mongoose.connect(process.env.DATABASE_URI)
  const db = mongoose.connection.db

  // --- Colors --------------------------------------------------------------
  for (const color of NEW_COLORS) {
    await db.collection('colors').findOneAndUpdate(
      { name: color.name },
      {
        $set: { name: color.name, hex: color.hex, sortOrder: color.sortOrder, isActive: true, updatedAt: now() },
        $setOnInsert: { createdAt: now(), __v: 0 },
      },
      { upsert: true },
    )
  }
  const colorDocs = await db.collection('colors').find({}).toArray()
  const colorByName = new Map(colorDocs.map((color) => [color.name.toLowerCase(), color]))
  console.log(`Colors available: ${colorDocs.length}`)

  // --- Media (one per colorway image) -------------------------------------
  const mediaByKey = new Map()
  for (const product of PRODUCTS) {
    for (const colorway of product.colorways) {
      const absolute = path.join(IMPORTS, colorway.file)
      if (!fs.existsSync(absolute)) throw new Error(`Missing image: ${absolute}`)
      const stat = fs.statSync(absolute)
      const filename = `import-${product.slug}-${slugify(colorway.color)}.jpg`
      const doc = await db.collection('media').findOneAndUpdate(
        { filename },
        {
          $set: {
            filename,
            mimeType: 'image/jpeg',
            filesize: stat.size,
            width: 1000,
            height: 1250,
            url: `/store/imports/${colorway.file}`,
            alt: `${product.name} — ${colorway.color}`,
            updatedAt: now(),
          },
          $setOnInsert: { createdAt: now(), __v: 0 },
        },
        { upsert: true, returnDocument: 'after' },
      )
      mediaByKey.set(`${product.slug}|${colorway.color}`, doc._id)
    }
  }
  console.log(`Media: ${mediaByKey.size}`)

  // --- Categories ---------------------------------------------------------
  const categoryBySlug = new Map()
  for (const category of CATEGORIES) {
    const doc = await db.collection('categories').findOneAndUpdate(
      { slug: category.slug },
      {
        $set: {
          name: category.name,
          slug: category.slug,
          sortOrder: category.sortOrder,
          showInNav: true,
          tileAlt: category.tileAlt,
          updatedAt: now(),
        },
        $setOnInsert: { createdAt: now(), __v: 0 },
      },
      { upsert: true, returnDocument: 'after' },
    )
    categoryBySlug.set(category.slug, doc._id)
  }
  // The jacket category already exists and keeps the user's tile images.
  const jackets = await db.collection('categories').findOne({ slug: 'jackets' })
  if (jackets) categoryBySlug.set('jackets', jackets._id)
  else {
    const doc = await db.collection('categories').insertOne({
      name: 'Track Jackets',
      slug: 'jackets',
      sortOrder: 4,
      showInNav: true,
      tileAlt: 'Sporty stripes, easy fits',
      createdAt: now(),
      updatedAt: now(),
      __v: 0,
    })
    categoryBySlug.set('jackets', doc.insertedId)
  }
  console.log(`Categories: ${categoryBySlug.size}`)

  // Category tiles point at prepared photos.
  for (const category of CATEGORIES) {
    const tile = mediaByKey.get(`${category.tile[0]}|${category.tile[1]}`)
    const tileHover = mediaByKey.get(`${category.tileHover[0]}|${category.tileHover[1]}`)
    await db.collection('categories').updateOne(
      { slug: category.slug },
      { $set: { tileImage: tile, tileHoverImage: tileHover, updatedAt: now() } },
    )
  }

  // --- Products -----------------------------------------------------------
  const productIds = new Map()
  for (let index = 0; index < PRODUCTS.length; index++) {
    const product = PRODUCTS[index]
    const images = []
    const colors = []
    const inventory = []

    product.colorways.forEach((colorway, order) => {
      const color = colorByName.get(colorway.color.toLowerCase())
      if (!color) throw new Error(`Unknown color "${colorway.color}" for ${product.slug}`)
      const mediaId = mediaByKey.get(`${product.slug}|${colorway.color}`)

      if (!colors.some((id) => id.equals(color._id))) colors.push(color._id)
      images.push({ image: mediaId, color: color.name, colorHex: color.hex, order, isMain: order === 0 })
      product.sizes.forEach((size, sizeIndex) => {
        inventory.push({
          color: color.name,
          colorHex: color.hex,
          size,
          quantity: colorway.stock[sizeIndex] ?? 0,
        })
      })
    })

    const mainId = images[0].image
    const hoverId = images[1]?.image

    const doc = {
      name: product.name,
      slug: product.slug,
      category: categoryBySlug.get(product.categorySlug),
      price: product.price,
      ...(product.compareAt ? { compareAt: product.compareAt } : {}),
      sizes: product.sizes,
      colors,
      ...(product.fit ? { fit: product.fit } : {}),
      image: mainId,
      hoverImage: hoverId,
      images,
      inventory,
      ...(product.status ? { status: product.status } : {}),
      active: true,
      sortOrder: index + 1,
      updatedAt: now(),
    }

    const result = await db.collection('products').findOneAndUpdate(
      { slug: product.slug },
      { $set: doc, $setOnInsert: { createdAt: now(), __v: 0 } },
      { upsert: true, returnDocument: 'after' },
    )
    productIds.set(product.slug, result._id)
    console.log(`  product ${product.slug} (${product.colorways.length} colors)`)
  }

  // --- Storefront curation ------------------------------------------------
  const settings = await db.collection('site-settings').findOne({})
  if (settings) {
    const featuredProducts = PRODUCTS.map((product) => productIds.get(product.slug))
    const categoryIds = ['hoodies', 'joggers', 'sneakers', 'jackets']
      .map((slug) => categoryBySlug.get(slug))
      .filter(Boolean)
    await db.collection('site-settings').updateOne(
      { _id: settings._id },
      {
        $set: {
          featuredProducts,
          featuredCategories: categoryIds,
          megaMenuCategories: categoryIds,
          updatedAt: now(),
        },
      },
    )
  }

  const counts = {
    products: await db.collection('products').countDocuments(),
    categories: await db.collection('categories').countDocuments(),
    colors: await db.collection('colors').countDocuments(),
    media: await db.collection('media').countDocuments(),
  }
  console.log('\nDone:', counts)

  await mongoose.disconnect()
}

main().catch(async (error) => {
  console.error(error)
  await mongoose.disconnect().catch(() => {})
  process.exitCode = 1
})
