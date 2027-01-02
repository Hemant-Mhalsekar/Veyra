# Veyra

An online shop for freeze-dried fruit, built for two countries (Kuwait and India) with a scroll-driven 3D home page.
This is a portfolio project: prices and stock are samples, and payments run in test mode.

Live: https://store-veyra.vercel.app

![Home page](docs/screens/home.webp)

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. No database is needed: without `DATABASE_URL` the shop runs on a real Postgres kept in memory, filled with sample data.

## Connect a database (Neon)

1. Create a free project at neon.com and copy the pooled connection string.
2. Copy `.env.example` to `.env.local` and paste the string after `DATABASE_URL=`.
3. Create the tables and the sample products. Run it again after pulling a change that adds a file to `drizzle/`. That is safe and never undoes a price you changed.

```bash
npm run db:setup
```

## Take test payments (Razorpay)

Put `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` in `.env.local` and in Vercel (see `.env.example`), and point a test-mode webhook at `/api/razorpay/webhook` with the events `order.paid`, `payment.captured`, `payment.failed`, `refund.processed` and `refund.failed`. Live keys are refused on purpose. Without keys, every order counts as paid.

## Emails (Brevo)

Put `BREVO_API_KEY` and `BREVO_SENDER` (an address verified in Brevo) in `.env.local` and in Vercel. They send the sign-in codes, and a mail when an order is placed, on its way, delivered or cancelled. Without them, `npm run dev` prints the code in the terminal and order mails are skipped. Vercel has no fixed address, so turn off "Blocking unauthorized IP addresses" for API keys in Brevo.

## Dashboard

Sign up in the shop, put that email in `ADMIN_EMAIL` (in `.env.local` and in Vercel), then open `/admin`. It asks for the password and an emailed code. From there you run the shop: orders, refunds, prices, stock, customers, reviews and messages. New products are added there too, with a photo.

## Sample customers

```bash
npm run db:sample
npm run db:sample -- remove
```

The first adds ten made-up customers with 25 orders, so the dashboard has something to show. They cannot sign in, get no email, and the dashboard says how many of its orders are samples. The second takes them out again and puts their pouches back.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the shop on your computer |
| `npm run build` | Build it the way Vercel does |
| `npm test` | Money, stock, orders, payments, accounts, emails, reviews and dashboard tests |
| `TEST_DATABASE_URL=... npm test` | Also race real connections for the last pouch. Use an EMPTY throwaway database: it is wiped |
| `npm run db:setup` | Create or update the tables |
| `npm run db:sample` | Add the sample customers, or remove them with `-- remove` |
| `npm run lint` / `npm run typecheck` | Code checks |
| `npm run db:generate` | Write a new migration after changing `src/db/schema.ts` |

## How it is put together

- **Next.js, TypeScript, Tailwind.** Every page is prebuilt and holds both prices; the country switch only changes which one shows. Visitors do not wake the database.
- **Postgres with Drizzle.** Money is stored as whole fils or paise. Prices are set by hand per country and never converted.
- **Stock lives in dated batches.** Expired batches are never sold. A bundle has no stock of its own, it is limited by its scarcest pouch.
- **Orders** (`src/db/orders.ts`). The server checks the form, price and stock again, then holds the pouches for 15 minutes, soonest-expiring batch first. An unpaid hold simply runs out, so nothing has to clean it up. Batches are locked while an order is made, so the last pouch is never sold twice, and pressing the button twice makes one order.
- **Payments** (`src/db/payments.ts`). The browser and Razorpay's webhook both report a payment, in any order, and both end in the same function. It reads the payment back from Razorpay, checks the amount, and can safely run many times. A payment that arrives after the pouches are gone is refunded. If the account cannot take dinars, Kuwait orders are charged in rupees at a fixed sample rate.
- **Accounts** (`src/db/customers.ts`). Sign up with name, email and password; the account is made only after a 6-digit code proves the email, because past guest orders are found through it. Passwords are stored with scrypt, codes and sign-in tokens as fingerprints. Guessing is limited, and nothing on the page says whether an email has an account. A forgotten password is reset with a code and signs out every other device; changing it, or deleting the account, needs the current one. Pages stay static and ask `/api/me` who is signed in.
- **Dashboard** (`src/db/admin.ts`, `src/app/admin`). One owner, set by an environment variable, with a password, an emailed code and its own 12-hour session. Every page and action gets the database through one function that checks this, so none can forget. Changes are written to a log in the same transaction. Cancelling marks the refund as owed before Razorpay is asked, so a failed refund stays visible until it works.
- **Tracking.** The customer sees the order's real history (`order_events`). The page asks again every 15 seconds and never receives personal details.
- **Order emails** (`src/db/mail.ts`). Each step in an order's history is mailed once. A step is claimed in the database before sending, so two servers never send it twice, and a failed mail gets three tries. Emails go out after the page has answered, so a slow mail service never holds up an order.
- **Reviews** (`src/db/reviews.ts`). Only someone who received a product can review it, once per order, and the owner checks it first. Until a product has a real review, the shop shows two examples marked "Sample". They never count towards the stars.
- **Product photos** are shrunk in the browser, checked by their first bytes and kept in Postgres, so no file storage is needed.
- **Three.js and GSAP.** The home story is a function of one scroll number (`src/three/story-scene.ts`), so it plays backwards exactly. Phones get lighter materials. Visitors who prefer less motion, or whose browser has no 3D, get the same story as still pictures.

- **Phones have their own home page** (`src/components/phone`): swipe a pouch to change flavour, tear it open, rub a kiwi until it is freeze-dried, tilt a tray of pieces, flick cards. Every gesture also has a button, and normal scrolling always works.
- **Bundles** are shown as five real pouches: a fan on cards, a 3D turntable on their own page (`src/three/bundle-scene.ts`).
- **Background.** Fruit slices wander behind every section (`src/fx/slices.ts`): they turn faint behind text, and burst into dried pieces when clicked. Products get a soft juice blot (`src/fx/splat.ts`). Sections meet in a vector wave (`src/components/edge.tsx`). All of it is off for visitors who prefer less motion.

```
src/app          pages and form actions
src/components   page parts
src/content      all text, ready for a second language
src/db           tables, sample data, connection
src/fx           floating slices, splashes and fruit rain
src/lib          money, catalogue and bag rules
src/three        3D scenes and materials
public/models    3D models
```

Read the story of how it was built in [docs/case-study.md](docs/case-study.md).

## Known limits

- The courier is a person pressing buttons in the dashboard. No parcel company is connected.
- Products added in the dashboard show a photo. The five 3D pouches and the bundles are set up in code (`src/db/seed.ts`).
- Order emails stop at 100 a day, to stay inside Brevo's free plan.
- Delivery fees are set in `src/lib/order.ts`.
