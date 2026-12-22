# ShopFlow

An online store with its own admin, built with Next.js, PostgreSQL, Prisma and Stripe.

## What it does

**Store:** search and filters, products with up to three options, collections, reviews, wishlist, guest or account checkout, discount codes, gift cards, shipping rates by country, order value and weight, sales tax by country or state, order tracking pages, journal and pages, sitemap and product structured data.

**Admin (`/admin`):** sales dashboard, products with image upload and variants, inventory, collections (hand-picked or by tag), orders with partial shipping, partial refunds, cancellation and packing slips, customers, abandoned cart reminders, discounts, gift cards, review moderation, content, contact inbox, staff and owner roles, shipping, tax and branding settings, CSV export, and product import in Shopify's CSV format.

**Not included:** point of sale, an app store or public API, drag-and-drop themes, selling in several currencies or languages at once, buying carrier labels or live carrier rates, automatic tax calculation, subscriptions, digital file delivery, selling gift cards as products, draft orders, several stock locations, social and marketplace channels.

## Run it

You need Node 22 or later and PostgreSQL. If you do not have PostgreSQL, Docker can run it:

```bash
docker run -d --name shopflow-db -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=shopflow postgres:16
```

Then:

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run db:seed                              # optional sample products
npm run admin:create -- you@example.com      # prints your password
npm run dev
```

The store is at http://localhost:3000 and the admin at http://localhost:3000/admin.

To try checkout without Stripe, set `ALLOW_TEST_PAYMENTS="true"` in `.env`. Orders then complete without charging anyone, so never set it on a live site.

## Take real payments

1. Put your Stripe secret key in `STRIPE_SECRET_KEY`. Start with a test key.
2. In Stripe, add a webhook to `https://your-domain/api/stripe/webhook` for these events, and put its signing secret in `STRIPE_WEBHOOK_SECRET`:
   - `checkout.session.completed`
   - `checkout.session.expired`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
3. Place a test order with card `4242 4242 4242 4242` and check that it shows as paid in the admin.

For local webhooks, run `stripe listen --forward-to localhost:3000/api/stripe/webhook` and use the secret it prints.

Orders are only marked paid by the webhook. If orders stay on "Awaiting payment", check the webhook first.

## Put it online

It runs anywhere that runs Node with a PostgreSQL database, including Vercel. Set the variables from `.env.example` in your host's settings, with `APP_URL` as your real `https://` address, then:

```bash
npm install
npm run build
npm run db:migrate
npm start
```

To create the owner account for the live database, run `npm run admin:create` with `.env` pointing at it.

Sign-in limits rely on the `X-Forwarded-For` header, so run the app behind a proxy or host that sets it. Uploaded images are stored in the database, which keeps hosting simple. Move them to object storage if you expect many thousands.

Before you open, replace the sample policy pages in **Content**, set your shipping rates and taxes in **Settings**, and set up email. The dashboard lists what is missing.

## Tests

```bash
createdb shopflow_test
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/shopflow_test npm run db:migrate
npm test
```

They cover pricing and the order lifecycle, including simultaneous checkouts and refunds. The tests erase the database they run against. Set `TEST_DATABASE_URL` to use another one.
