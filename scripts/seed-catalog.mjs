#!/usr/bin/env node
/**
 * Seed a complete Tengu catalogue: categories, colors, products, local product
 * photography, and storefront copy.
 *
 * Usage:
 *   pnpm seed                 # create/update the demo catalogue
 *   pnpm seed --refresh-images # re-download and re-crop every product photo
 *
 * Product photos are downloaded from Unsplash, cropped to the storefront's 4:5
 * ratio, and saved under public/store/catalog so the storefront never depends
 * on a hotlinked image. The script is idempotent: rerunning it updates the same
 * slugs, names and media files instead of creating duplicates.
 */
import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import mongoose from 'mongoose'
import sharp from 'sharp'

const REFRESH_IMAGES = process.argv.includes('--refresh-images')
const ROOT = path.resolve(import.meta.dirname, '..')
const CATALOG_DIR = path.join(ROOT, 'public', 'store', 'catalog')

const COLORS = [
  { name: 'Bone', hex: '#E8E0D0', sortOrder: 1 },
  { name: 'Clay', hex: '#A56A4E', sortOrder: 2 },
  { name: 'Concrete Grey', hex: '#8A8A85', sortOrder: 3 },
  { name: 'Vermilion', hex: '#C7332B', sortOrder: 4 },
  { name: 'Washed Black', hex: '#1A1A1A', sortOrder: 5 },
  { name: 'Olive', hex: '#556B4A', sortOrder: 6 },
  { name: 'Slate Blue', hex: '#5B6B7A', sortOrder: 7 },
  { name: 'Rose', hex: '#C99A94', sortOrder: 8 },
  { name: 'Deep Indigo', hex: '#26324B', sortOrder: 9 },
  { name: 'Natural', hex: '#D8C7A8', sortOrder: 10 },
]

const CATEGORIES = [
  {
    name: 'Hoodies',
    slug: 'hoodies',
    sortOrder: 1,
    tileAlt: 'Heavyweight fleece, cut boxy',
    tileSource: '1517841905240-472988babdf9',
  },
  {
    name: 'Tees',
    slug: 'tees',
    sortOrder: 2,
    tileAlt: 'Wide cuts, dense cotton',
    tileSource: '1622519407650-3df9883f76a5',
  },
  {
    name: 'Joggers',
    slug: 'joggers',
    sortOrder: 3,
    tileAlt: 'Cut for movement',
    tileSource: '1552902865-b72c031ac5ea',
  },
  {
    name: 'Outerwear',
    slug: 'outerwear',
    sortOrder: 4,
    tileAlt: 'After-dark layers',
    tileSource: '1638247025967-b4e38f787b76',
  },
  {
    name: 'Accessories',
    slug: 'accessories',
    sortOrder: 5,
    tileAlt: 'Carry the mark',
    tileSource: '1553062407-98eeb64c6a62',
  },
]

const APPAREL_SIZES = ['S', 'M', 'L', 'XL', 'XXL']

/**
 * Each product points at one Unsplash source. The script produces two local
 * photos from it: a 4:5 cover and a tighter 4:5 fabric/detail crop.
 */
const PRODUCTS = [
  {
    slug: 'kumo-heavy-hoodie',
    name: 'Kumo Heavy Hoodie',
    category: 'Hoodies',
    price: 8900,
    compareAt: 10900,
    color: 'Bone',
    fit: 'Oversized',
    status: 'sale',
    daysAgo: 18,
    sizes: APPAREL_SIZES,
    stock: [6, 9, 8, 5, 2],
    source: '1620799140188-3b2a02fd9a77',
    position: 'centre',
    alt: 'Bone heavyweight hoodie on a hanger',
  },
  {
    slug: 'clay-zip-hoodie',
    name: 'Clay Zip Hoodie',
    category: 'Hoodies',
    price: 9800,
    color: 'Clay',
    fit: 'Oversized',
    status: 'new',
    daysAgo: 6,
    sizes: APPAREL_SIZES,
    stock: [4, 7, 6, 4, 2],
    source: '1578768079052-aa76e52ff62e',
    position: 'centre',
    alt: 'Clay brown zip hoodie on a hanger',
  },
  {
    slug: 'shadow-hoodie',
    name: 'Shadow Hoodie',
    category: 'Hoodies',
    price: 9500,
    color: 'Concrete Grey',
    fit: 'Relaxed',
    status: 'new',
    daysAgo: 3,
    sizes: APPAREL_SIZES,
    stock: [5, 8, 7, 3, 1],
    source: '1517841905240-472988babdf9',
    position: 'attention',
    alt: 'Concrete grey oversized hoodie',
  },
  {
    slug: 'vermilion-hoodie',
    name: 'Vermilion Hoodie',
    category: 'Hoodies',
    price: 8500,
    compareAt: 9500,
    color: 'Vermilion',
    fit: 'Oversized',
    status: 'sale',
    daysAgo: 40,
    sizes: APPAREL_SIZES,
    stock: [0, 2, 3, 0, 0],
    source: '1548126032-079a0fb0099d',
    position: 'attention',
    alt: 'Vermilion red hoodie layered under a dark jacket',
  },
  {
    slug: 'foundation-tee',
    name: 'Foundation Tee',
    category: 'Tees',
    price: 3900,
    color: 'Bone',
    fit: 'Regular',
    status: 'new',
    daysAgo: 2,
    sizes: APPAREL_SIZES,
    stock: [12, 15, 14, 8, 4],
    source: '1620799139507-2a76f79a2f4d',
    position: 'centre',
    alt: 'Bone heavyweight cotton t-shirt flat lay',
  },
  {
    slug: 'ink-tee',
    name: 'Ink Tee',
    category: 'Tees',
    price: 4200,
    color: 'Washed Black',
    fit: 'Regular',
    daysAgo: 45,
    sizes: APPAREL_SIZES,
    stock: [9, 11, 10, 6, 3],
    source: '1622519407650-3df9883f76a5',
    position: 'attention',
    alt: 'Washed black boxy t-shirt on a model',
  },
  {
    slug: 'kage-tee',
    name: 'Kage Tee',
    category: 'Tees',
    price: 4000,
    compareAt: 4800,
    color: 'Washed Black',
    fit: 'Relaxed',
    status: 'sale',
    daysAgo: 8,
    sizes: APPAREL_SIZES,
    stock: [7, 9, 8, 5, 2],
    source: '1503342217505-b0a15ec3261c',
    position: 'attention',
    alt: 'Washed black graphic t-shirt on a model',
  },
  {
    slug: 'utility-cargo',
    name: 'Utility Cargo',
    category: 'Joggers',
    price: 7900,
    color: 'Olive',
    fit: 'Relaxed',
    status: 'new',
    daysAgo: 4,
    sizes: APPAREL_SIZES,
    stock: [4, 6, 5, 3, 1],
    source: '1552902865-b72c031ac5ea',
    position: 'attention',
    alt: 'Olive technical cargo trousers on a model',
  },
  {
    slug: 'motion-jogger',
    name: 'Motion Jogger',
    category: 'Joggers',
    price: 6900,
    compareAt: 7900,
    color: 'Slate Blue',
    fit: 'Relaxed',
    status: 'sale',
    daysAgo: 30,
    sizes: APPAREL_SIZES,
    stock: [0, 3, 4, 2, 0],
    source: '1506629082955-511b1aa562c8',
    position: 'centre',
    alt: 'Slate blue technical joggers with hand in pocket',
  },
  {
    slug: 'rose-jogger',
    name: 'Rose Jogger',
    category: 'Joggers',
    price: 6500,
    color: 'Rose',
    fit: 'Relaxed',
    daysAgo: 50,
    sizes: APPAREL_SIZES,
    stock: [6, 7, 6, 4, 2],
    source: '1594633312681-425c7b97ccd1',
    position: 'attention',
    alt: 'Rose pink relaxed joggers on a model',
  },
  {
    slug: 'noragi-overshirt',
    name: 'Noragi Overshirt',
    category: 'Outerwear',
    price: 12500,
    color: 'Deep Indigo',
    fit: 'Relaxed',
    status: 'new',
    daysAgo: 5,
    sizes: APPAREL_SIZES,
    stock: [3, 5, 4, 2, 1],
    source: '1596755094514-f87e34085b2c',
    position: 'centre',
    alt: 'Indigo chore jacket on a hanger',
  },
  {
    slug: 'type-iii-jacket',
    name: 'Type III Jacket',
    category: 'Outerwear',
    price: 13900,
    color: 'Deep Indigo',
    fit: 'Regular',
    daysAgo: 60,
    sizes: APPAREL_SIZES,
    stock: [4, 6, 5, 3, 1],
    source: '1611312449408-fcece27cdbb7',
    position: 'centre',
    alt: 'Indigo denim jacket on a hanger',
  },
  {
    slug: 'field-jacket',
    name: 'Field Jacket',
    category: 'Outerwear',
    price: 11900,
    compareAt: 13900,
    color: 'Clay',
    fit: 'Regular',
    status: 'sale',
    daysAgo: 35,
    sizes: APPAREL_SIZES,
    stock: [2, 4, 3, 2, 0],
    source: '1638247025967-b4e38f787b76',
    position: 'attention',
    alt: 'Clay brown field jacket on a model',
  },
  {
    slug: 'canvas-cap',
    name: 'Canvas Cap',
    category: 'Accessories',
    price: 2900,
    color: 'Natural',
    status: 'new',
    daysAgo: 1,
    sizes: ['One size'],
    stock: [24],
    source: '1622445275576-721325763afe',
    position: 'centre',
    alt: 'Natural canvas cap',
  },
  {
    slug: 'kuro-backpack',
    name: 'Kuro Backpack',
    category: 'Accessories',
    price: 4900,
    color: 'Washed Black',
    status: 'soldout',
    daysAgo: 70,
    sizes: ['One size'],
    stock: [0],
    source: '1553062407-98eeb64c6a62',
    position: 'centre',
    alt: 'Black technical backpack',
  },
]

const SITE_COPY = {
  announcementLeft: {
    en: 'Cash on delivery',
    fr: 'Paiement à la livraison',
    ar: 'الدفع عند الاستلام',
  },
  announcementCenter: {
    en: 'Fast delivery to all 58 wilayas',
    fr: 'Livraison rapide dans les 58 wilayas',
    ar: 'توصيل سريع إلى 58 ولاية',
  },
  announcementRight: {
    en: 'Easy exchange',
    fr: 'Échange facile',
    ar: 'تبديل سهل',
  },
  heroEyebrow: {
    en: 'AW26 — Mountain Spirit',
    fr: 'AH26 — Esprit de la montagne',
    ar: 'خريف 26 — روح الجبل',
  },
  heroCopy: {
    en: 'Heavyweight fleece, technical joggers and indigo layering. Small runs, cut heavy — when a piece is gone, it is gone.',
    fr: 'Molleton épais, joggers techniques et superpositions indigo. Petites séries, coupes amples — une pièce partie ne revient pas.',
    ar: 'قماش ثقيل، بناطيل تقنية وطبقات نيليّة. إصدارات محدودة، وحين تنفد القطعة لا تعود.',
  },
  promoHeadline: {
    en: 'Drop 04 — Low stock',
    fr: 'Drop 04 — Stock limité',
    ar: 'الإصدار 04 — كمية محدودة',
  },
  promoSubtext: {
    en: 'The ridge does not wait.',
    fr: 'La crête n’attend pas.',
    ar: 'الجبل لا ينتظر.',
  },
  promoCtaText: {
    en: 'Shop the drop',
    fr: 'Voir le drop',
    ar: 'تسوّق الإصدار',
  },
  storyHeadline: {
    en: '04 — The legend',
    fr: '04 — La légende',
    ar: '04 — الأسطورة',
  },
  storyBody: {
    en: 'Something watches from the ridge.',
    fr: 'Quelque chose veille sur la crête.',
    ar: 'شيءٌ يراقب من قمة الجبل.',
  },
  storyCtaText: {
    en: 'Read the legend',
    fr: 'Lire la légende',
    ar: 'اقرأ الأسطورة',
  },
  newsletterHeadline: {
    en: 'Join the watch',
    fr: 'Rejoindre la veille',
    ar: 'انضم إلى الحراسة',
  },
  newsletterSubtext: {
    en: 'Early access to drops, restocks and the occasional field note.',
    fr: 'Accès anticipé aux drops, restocks et notes de terrain.',
    ar: 'وصول مبكر للإصدارات وإعادة التوفير وملاحظات ميدانية.',
  },
  newsletterPlaceholder: {
    en: 'you@example.com',
    fr: 'vous@exemple.com',
    ar: 'you@example.com',
  },
  newsletterButtonText: {
    en: 'Join',
    fr: 'Rejoindre',
    ar: 'انضم',
  },
}

const now = new Date()
const daysAgo = (days) => new Date(now.getTime() - days * 86_400_000)
const objectId = () => new mongoose.Types.ObjectId()

async function fetchImage(source) {
  const url = `https://images.unsplash.com/photo-${source}?auto=format&fit=max&w=1800&q=88`
  const response = await fetch(url, { signal: AbortSignal.timeout(45_000) })
  if (!response.ok) throw new Error(`Unsplash image ${source} failed (${response.status})`)
  return Buffer.from(await response.arrayBuffer())
}

async function crop(source, file, { width, height, position = 'centre', zoom = 1 }) {
  const target = path.join(CATALOG_DIR, file)
  if (!REFRESH_IMAGES && fs.existsSync(target)) {
    const metadata = await sharp(target).metadata()
    return { path: target, width: metadata.width, height: metadata.height }
  }

  const input = await fetchImage(source)
  let image = sharp(input).rotate().resize(width, height, { fit: 'cover', position })

  if (zoom > 1) {
    const innerWidth = Math.round(width * zoom)
    const innerHeight = Math.round(height * zoom)
    image = sharp(input)
      .rotate()
      .resize(innerWidth, innerHeight, { fit: 'cover', position })
      .extract({
        left: Math.round((innerWidth - width) / 2),
        top: Math.round((innerHeight - height) / 2),
        width,
        height,
      })
  }

  await image.jpeg({ quality: 86, mozjpeg: true }).toFile(target)
  return { path: target, width, height }
}

async function writeCatalogImages(products) {
  fs.mkdirSync(CATALOG_DIR, { recursive: true })
  const images = new Map()

  for (const product of products) {
    const main = await crop(product.source, `${product.slug}-main.jpg`, {
      width: 1000,
      height: 1250,
      position: product.position,
    })
    const detail = await crop(product.source, `${product.slug}-detail.jpg`, {
      width: 800,
      height: 1000,
      position: 'centre',
      zoom: 1.7,
    })
    images.set(product.slug, { main, detail })
    console.log(`  image  ${product.slug}`)
  }

  return images
}

async function main() {
  if (!process.env.DATABASE_URI) throw new Error('DATABASE_URI is not set')
  await mongoose.connect(process.env.DATABASE_URI)
  const db = mongoose.connection.db

  console.log('• Preparing local product photography')
  const images = await writeCatalogImages(PRODUCTS)

  const promo = await crop('1523398002811-999ca8dec234', 'editorial-promo.jpg', {
    width: 2000,
    height: 1100,
    position: 'attention',
  })
  const story = await crop('1638247025967-b4e38f787b76', 'editorial-story.jpg', {
    width: 2000,
    height: 1200,
    position: 'attention',
  })
  const hero = {
    path: path.join(ROOT, 'public', 'store', 'hero-new.jpg'),
    width: 2048,
    height: 1365,
  }
  console.log('• Preparing editorial imagery')

  // --- Colors -------------------------------------------------------------
  const colorIds = new Map()
  for (const color of COLORS) {
    const doc = await db.collection('colors').findOneAndUpdate(
      { name: color.name },
      {
        $set: {
          name: color.name,
          hex: color.hex,
          sortOrder: color.sortOrder,
          isActive: true,
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date(), __v: 0 },
      },
      { upsert: true, returnDocument: 'after' },
    )
    colorIds.set(color.name, doc._id)
  }
  console.log(`• Colors: ${colorIds.size}`)

  // --- Media --------------------------------------------------------------
  const mediaId = async (filename, file, alt, urlOverride) => {
    const absolute = file.path
    const stat = fs.statSync(absolute)
    const url = urlOverride ?? `/store/catalog/${path.basename(absolute)}`
    const doc = await db.collection('media').findOneAndUpdate(
      { filename },
      {
        $set: {
          filename,
          mimeType: 'image/jpeg',
          filesize: stat.size,
          width: file.width,
          height: file.height,
          url,
          alt,
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date(), __v: 0 },
      },
      { upsert: true, returnDocument: 'after' },
    )
    return doc._id
  }

  const productMedia = new Map()
  for (const product of PRODUCTS) {
    const pair = images.get(product.slug)
    const mainId = await mediaId(
      `seed-${product.slug}-main.jpg`,
      pair.main,
      product.alt,
    )
    const detailId = await mediaId(
      `seed-${product.slug}-detail.jpg`,
      pair.detail,
      `${product.name} fabric detail`,
    )
    productMedia.set(product.slug, { mainId, detailId })
  }

  const heroId = await mediaId(
    'seed-editorial-hero.jpg',
    hero,
    'Black heavyweight fleece close-up',
    '/store/hero-new.jpg',
  )
  const promoId = await mediaId(
    'seed-editorial-promo.jpg',
    promo,
    'Streetwear editorial at dusk',
  )
  const storyId = await mediaId(
    'seed-editorial-story.jpg',
    story,
    'Field jacket and denim editorial',
  )

  // --- Categories ---------------------------------------------------------
  const categoryIds = new Map()
  for (const category of CATEGORIES) {
    const matchingProduct = PRODUCTS.find((product) => product.category === category.name)
    const media = matchingProduct ? productMedia.get(matchingProduct.slug) : undefined
    const tileImage = media?.mainId ?? heroId
    const tileHoverImage = media?.detailId ?? heroId
    const doc = await db.collection('categories').findOneAndUpdate(
      { slug: category.slug },
      {
        $set: {
          name: category.name,
          slug: category.slug,
          sortOrder: category.sortOrder,
          showInNav: true,
          tileImage,
          tileHoverImage,
          tileAlt: category.tileAlt,
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date(), __v: 0 },
      },
      { upsert: true, returnDocument: 'after' },
    )
    categoryIds.set(category.name, doc._id)
  }
  console.log(`• Categories: ${categoryIds.size}`)

  // --- Products -----------------------------------------------------------
  const productIds = new Map()
  for (let index = 0; index < PRODUCTS.length; index++) {
    const product = PRODUCTS[index]
    const media = productMedia.get(product.slug)
    const colorId = colorIds.get(product.color)
    const colorHex = COLORS.find((color) => color.name === product.color)?.hex
    const inventory = product.sizes.map((size, i) => ({
      color: product.color,
      colorHex,
      size,
      quantity: product.stock[i] ?? 0,
    }))
    const createdAt = daysAgo(product.daysAgo)

    const doc = {
      name: product.name,
      slug: product.slug,
      category: categoryIds.get(product.category),
      price: product.price,
      ...(product.compareAt ? { compareAt: product.compareAt } : {}),
      sizes: product.sizes,
      colors: [colorId],
      ...(product.fit ? { fit: product.fit } : {}),
      image: media.mainId,
      hoverImage: media.detailId,
      images: [
        {
          image: media.mainId,
          color: product.color,
          colorHex,
          order: 0,
          isMain: true,
        },
        {
          image: media.detailId,
          color: product.color,
          colorHex,
          order: 1,
          isMain: false,
        },
      ],
      inventory,
      ...(product.status ? { status: product.status } : {}),
      active: true,
      sortOrder: index + 1,
      createdAt,
      updatedAt: new Date(),
    }

    const result = await db.collection('products').findOneAndUpdate(
      { slug: product.slug },
      { $set: doc, $setOnInsert: { __v: 0 } },
      { upsert: true, returnDocument: 'after' },
    )
    productIds.set(product.slug, result._id)
    console.log(`  product ${product.slug}`)
  }
  console.log(`• Products: ${productIds.size}`)

  // --- Site settings ------------------------------------------------------
  const featured = [
    'shadow-hoodie',
    'kumo-heavy-hoodie',
    'foundation-tee',
    'utility-cargo',
    'motion-jogger',
    'noragi-overshirt',
    'field-jacket',
    'canvas-cap',
  ].map((slug) => productIds.get(slug))

  const featuredCategories = ['Hoodies', 'Tees', 'Joggers', 'Outerwear'].map((name) =>
    categoryIds.get(name),
  )
  const megaMenuCategories = CATEGORIES.map((category) => categoryIds.get(category.name))

  const settings = {
    announcementLeft: SITE_COPY.announcementLeft,
    announcementCenter: SITE_COPY.announcementCenter,
    announcementRight: SITE_COPY.announcementRight,
    heroImage: heroId,
    heroImageAlt: 'Black heavyweight fleece close-up',
    heroEyebrow: SITE_COPY.heroEyebrow,
    heroCopy: SITE_COPY.heroCopy,
    featuredProducts: featured,
    featuredCategories,
    megaMenuCategories,
    promoEnabled: true,
    promoImage: promoId,
    promoImageAlt: 'Streetwear editorial at dusk',
    promoHeadline: SITE_COPY.promoHeadline,
    promoSubtext: SITE_COPY.promoSubtext,
    promoCtaText: SITE_COPY.promoCtaText,
    promoCtaLink: '#/shop',
    promoAlignment: 'left',
    promoColorScheme: 'dark',
    storyEnabled: true,
    storyImage: storyId,
    storyImageAlt: 'Field jacket and denim editorial',
    storyHeadline: SITE_COPY.storyHeadline,
    storyBody: SITE_COPY.storyBody,
    storyCtaText: SITE_COPY.storyCtaText,
    storyCtaLink: '#/about',
    newsletterEnabled: true,
    newsletterHeadline: SITE_COPY.newsletterHeadline,
    newsletterSubtext: SITE_COPY.newsletterSubtext,
    newsletterPlaceholder: SITE_COPY.newsletterPlaceholder,
    newsletterButtonText: SITE_COPY.newsletterButtonText,
    contactEmail: 'studio@tengu.dz',
    phone: '+213 550 12 34 56',
    instagramUrl: 'https://www.instagram.com/tengu_clthng/',
    updatedAt: new Date(),
  }

  const existingSettings = await db.collection('site-settings').findOne({})
  if (existingSettings) {
    await db.collection('site-settings').updateOne(
      { _id: existingSettings._id },
      { $set: settings },
    )
  } else {
    await db.collection('site-settings').insertOne({
      ...settings,
      createdAt: new Date(),
      __v: 0,
    })
  }
  console.log('• Site settings updated')

  const counts = {
    products: await db.collection('products').countDocuments(),
    categories: await db.collection('categories').countDocuments(),
    colors: await db.collection('colors').countDocuments(),
    media: await db.collection('media').countDocuments(),
  }
  console.log('\nDone:', counts)
  console.log('Product photos:', path.relative(ROOT, CATALOG_DIR))

  await mongoose.disconnect()
}

main().catch(async (error) => {
  console.error(error)
  await mongoose.disconnect().catch(() => {})
  process.exitCode = 1
})
