import { PrismaClient } from '@prisma/client';
import { syncProductSummary } from '../src/lib/catalog';

const db = new PrismaClient();
if (await db.product.count()) {
  console.log('The catalog already has products, so nothing was seeded.');
  process.exit(0);
}

type SeedVariant = { options?: string[]; price: number; was?: number; stock: number; image?: string; grams?: number };
type SeedProduct = { title: string; type: string; tags: string[]; featured?: boolean; optionNames?: string[]; images: string[]; description: string; variants: SeedVariant[] };
const img = (name: string) => `/demo/${name}.webp`;

const products: SeedProduct[] = [
  {
    title: 'Ripple Mug', type: 'Kitchen', tags: ['ceramic', 'gifts'], featured: true, optionNames: ['Color'], images: ['mug-cobalt', 'mug-tomato', 'mug-moss'],
    description: 'A 12 oz stoneware mug with a wide handle and a hand-painted ripple.\n\n- Dishwasher and microwave safe\n- 9 cm tall, holds 350 ml\n- Glazed inside and out',
    variants: [
      { options: ['Cobalt'], price: 2400, stock: 40, image: 'mug-cobalt', grams: 380 },
      { options: ['Tomato'], price: 2400, stock: 25, image: 'mug-tomato', grams: 380 },
      { options: ['Moss'], price: 2400, stock: 3, image: 'mug-moss', grams: 380 },
    ],
  },
  {
    title: 'Dome Lamp', type: 'Lighting', tags: ['lighting'], featured: true, optionNames: ['Color'], images: ['lamp-mustard', 'lamp-tomato'],
    description: 'A steel table lamp with a deep dome shade that keeps the glare off your eyes and the light on the table.\n\n- 42 cm tall, 30 cm shade\n- Takes one E26/E27 bulb, not included\n- In-line dimmer',
    variants: [
      { options: ['Mustard'], price: 12800, stock: 12, image: 'lamp-mustard', grams: 2400 },
      { options: ['Tomato'], price: 12800, stock: 8, image: 'lamp-tomato', grams: 2400 },
    ],
  },
  {
    title: 'Stovetop Kettle', type: 'Kitchen', tags: ['kitchen'], featured: true, optionNames: ['Color'], images: ['kettle-tomato', 'kettle-moss'],
    description: 'Enamelled steel, a wooden knob that stays cool, and a spout that pours without dribbling. Holds 1.8 litres and works on every hob, including induction.',
    variants: [
      { options: ['Tomato'], price: 6800, was: 8500, stock: 18, image: 'kettle-tomato', grams: 1300 },
      { options: ['Moss'], price: 6800, was: 8500, stock: 0, image: 'kettle-moss', grams: 1300 },
    ],
  },
  {
    title: 'Bottle Vase', type: 'Decor', tags: ['ceramic', 'gifts'], featured: true, optionNames: ['Color', 'Size'], images: ['vase-pink', 'vase-ink'],
    description: 'A narrow neck makes three stems look like an arrangement. Watertight stoneware with two hand-cut bands.\n\nSmall is 18 cm tall. Large is 28 cm tall.',
    variants: [
      { options: ['Pink', 'Small'], price: 3800, stock: 14, image: 'vase-pink', grams: 700 },
      { options: ['Pink', 'Large'], price: 5600, stock: 9, image: 'vase-pink', grams: 1200 },
      { options: ['Ink', 'Small'], price: 3800, stock: 11, image: 'vase-ink', grams: 700 },
      { options: ['Ink', 'Large'], price: 5600, stock: 4, image: 'vase-ink', grams: 1200 },
    ],
  },
  {
    title: 'Nesting Bowls', type: 'Kitchen', tags: ['ceramic', 'kitchen'], images: ['bowls'],
    description: 'Three stoneware bowls that stack into the space of one. 14, 18 and 24 cm across, for eggs, salad and bread dough in that order.',
    variants: [{ price: 7200, stock: 16, grams: 2100 }],
  },
  {
    title: 'Slow Candle', type: 'Decor', tags: ['gifts'], optionNames: ['Scent'], images: ['candle-fig', 'candle-cedar'],
    description: 'Soy and beeswax in a reusable tumbler. Burns for about 50 hours.',
    variants: [
      { options: ['Black Fig'], price: 3200, stock: 30, image: 'candle-fig', grams: 520 },
      { options: ['Cedar'], price: 3200, stock: 27, image: 'candle-cedar', grams: 520 },
    ],
  },
  {
    title: 'Checked Tea Towel', type: 'Kitchen', tags: ['kitchen', 'linen'], optionNames: ['Color'], images: ['towel', 'towel-tomato'],
    description: 'Washed linen that dries glasses without leaving lint. 50 × 70 cm, with a loop for hanging.',
    variants: [
      { options: ['Cobalt'], price: 1600, was: 2000, stock: 60, image: 'towel', grams: 120 },
      { options: ['Tomato'], price: 1600, was: 2000, stock: 45, image: 'towel-tomato', grams: 120 },
    ],
  },
  {
    title: 'Sunrise Tote', type: 'Bags', tags: ['gifts'], images: ['tote'],
    description: 'Heavy 16 oz canvas with reinforced handles long enough for a winter coat. Stands up by itself while you pack it.',
    variants: [{ price: 2800, stock: 50, grams: 400 }],
  },
  {
    title: 'Pocket Notebook', type: 'Stationery', tags: ['gifts', 'paper'], optionNames: ['Color'], images: ['notebook-cobalt', 'notebook-tomato'],
    description: '144 dotted pages of 100 gsm paper that takes fountain pen ink. Lies flat when open.',
    variants: [
      { options: ['Cobalt'], price: 1800, stock: 80, image: 'notebook-cobalt', grams: 210 },
      { options: ['Tomato'], price: 1800, stock: 72, image: 'notebook-tomato', grams: 210 },
    ],
  },
  {
    title: 'Round Serving Board', type: 'Kitchen', tags: ['kitchen', 'wood'], images: ['board'],
    description: 'Solid acacia, 32 cm across, finished with food-safe oil. Hang it by the handle between dinners.',
    variants: [{ price: 4400, stock: 5, grams: 1100 }],
  },
];

for (const [index, p] of products.entries()) {
  const handle = p.title.toLowerCase().replace(/\s+/g, '-');
  const product = await db.product.create({
    data: {
      handle, title: p.title, description: p.description, vendor: 'House', productType: p.type, tags: p.tags, status: 'ACTIVE', featured: p.featured ?? false,
      optionNames: p.optionNames ?? [],
      createdAt: new Date(Date.now() - index * 86_400_000),
      images: { create: p.images.map((name, position) => ({ url: img(name), alt: p.title, position })) },
      variants: {
        create: p.variants.map((v, position) => ({
          position, title: v.options?.join(' / ') ?? 'Default', options: v.options ?? [], price: v.price, compareAtPrice: v.was, cost: Math.round(v.price * 0.4),
          inventory: v.stock, weightGrams: v.grams, imageUrl: v.image && img(v.image), sku: `${handle.slice(0, 6).toUpperCase()}-${index + 1}${position}`,
        })),
      },
    },
  });
  await syncProductSummary(db, product.id);
}

const kitchen = products.filter((p) => p.type === 'Kitchen').map((p) => p.title);
await db.collection.create({
  data: {
    handle: 'kitchen', title: 'Kitchen', description: 'Everyday tools that can stay out on the counter.', imageUrl: img('kettle-tomato'), position: 0,
    products: { create: (await db.product.findMany({ where: { title: { in: kitchen } } })).map((p, position) => ({ productId: p.id, position })) },
  },
});
await db.collection.create({ data: { handle: 'gifts', title: 'Gifts', description: 'Small things that are easy to wrap.', imageUrl: img('candle-fig'), position: 1, autoTag: 'gifts' } });
await db.collection.create({ data: { handle: 'ceramics', title: 'Ceramics', description: 'Stoneware for drinking, eating and flowers.', imageUrl: img('vase-pink'), position: 2, autoTag: 'ceramic' } });

await db.shippingZone.create({
  data: { name: 'United States', countries: ['US'], rates: { create: [
    { name: 'Standard', detail: '3 to 5 business days', price: 600, maxSubtotal: 7499 },
    { name: 'Free standard', detail: '3 to 5 business days', price: 0, minSubtotal: 7500 },
    { name: 'Express', detail: '1 to 2 business days', price: 1800 },
  ] } },
});
await db.shippingZone.create({ data: { name: 'International', countries: ['*'], rates: { create: [{ name: 'International', detail: '7 to 14 business days', price: 2400 }] } } });

await db.discount.create({ data: { code: 'WELCOME10', type: 'PERCENTAGE', value: 10, oncePerCustomer: true } });
await db.discount.create({ data: { code: 'SHIPFREE', type: 'FREE_SHIPPING', minSubtotal: 4000 } });

const page = (handle: string, title: string, body: string) => ({ kind: 'PAGE' as const, handle, title, body, published: true });
await db.content.createMany({
  data: [
    page('about', 'About us', 'This is sample text. Replace it in **Admin → Content** with the story of your store.'),
    page('shipping-and-returns', 'Shipping and returns', 'This is sample text. Describe your delivery times and returns policy here before you open.'),
    page('privacy', 'Privacy policy', 'This is sample text. Add your own privacy policy before you open.'),
    page('terms', 'Terms of service', 'This is sample text. Add your own terms before you open.'),
    {
      kind: 'POST', handle: 'three-stems', title: 'Three stems are enough', published: true, imageUrl: img('vase-ink'), author: 'The shop',
      excerpt: 'A narrow-necked vase does most of the arranging for you.',
      body: 'You do not need a bouquet. Pick three stems of different heights, strip the leaves below the waterline, and let the neck of the vase hold them apart.\n\n## Keep them going\n\nTrim a centimetre off the ends every other day and change the water when you do.',
    },
  ],
});

await db.settings.create({
  data: {
    id: 1, storeName: 'ShopFlow', tagline: 'Bright, useful things for the house', announcement: 'Free US shipping on orders over $75',
    heroTitle: 'Bright things for plain rooms', heroText: 'Mugs, lamps and vases in colors that hold their own.', heroImageUrl: img('hero'),
  },
});
console.log(`Seeded ${products.length} products. Create your admin login with: npm run admin:create -- you@example.com`);
await db.$disconnect();
