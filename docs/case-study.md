# Veyra: a two-country fruit shop, from 3D home page to refund button

Veyra sells freeze-dried fruit in Kuwait and India. It began as a Shopify store. This version is a full rebuild: storefront, database, payments, accounts and dashboard. It is a portfolio project, so stock and prices are samples and payments run in Razorpay's test mode.

**Live:** https://store-veyra.vercel.app

**Built with:** Next.js, TypeScript, Tailwind, Postgres (Neon), Drizzle, Three.js, GSAP, Razorpay, Brevo, Vercel

![The home page](screens/home.webp)

## The idea

Freeze-dried fruit is hard to explain with a flat photo: it is light, loud and crunchy. So the home page shows it. As you scroll, a pouch opens, pieces fly out and fruit loses its water in front of you. Behind that sits an ordinary shop that has to be exact about money and stock.

## Problems worth telling

### 1. Two countries, one fast website

A dinar has three decimals and a rupee has two. Prices are set by hand for each country and stored as whole fils or paise, so nothing is ever converted or rounded. Every page is prebuilt with both prices in it, and one attribute on the page decides which one shows. Switching country is instant and never wakes the database.

### 2. Selling the last pouch once

Food expires, so stock lives in dated batches and the one that expires first is sold first. A bundle has no stock of its own: it takes the pouches inside it.

When someone starts to pay, their pouches are held for 15 minutes. A hold simply runs out, so there is no clean-up job that could fail. Batches are locked while an order is made. A test sends 12 buyers after the last 3 pouches at the same moment, on a real Postgres, and exactly 3 succeed.

### 3. Payments that arrive twice, late or never

A customer can close the page right after paying, so both the browser and Razorpay's webhook report the payment. Both end in the same function, which can run any number of times. It reads the payment back from Razorpay and compares the amount, so a fake "I paid" message does nothing. If the money comes after the hold ran out and the pouches are gone, it is refunded.

### 4. Accounts that don't leak

Guest orders are found by email, which means an account must prove its email first. Otherwise anyone could sign up with a stranger's address and read their orders. Sign-in, sign-up and reset give the same answers whether or not an email is known. Changing a password asks for the old one, because someone holding an unlocked phone is signed in too.

### 5. A dashboard with one door

![The dashboard](screens/dashboard.webp)

The dashboard needs the owner's password and an emailed code. Every page and every button gets the database through a single function that checks this, so a new page cannot forget to. Moving an order forward changes the customer's tracking page within seconds. Cancelling writes "refund owed" in the same step as the cancellation, and only then calls Razorpay. If that call fails, the order shows "Refund stuck" until it works.

## The bug that taught me the most

After one merge, the live home page lost every animation. On my computer it was fine.

On Vercel, the server saw the home page under a different internal address. It left out one small gold marker that the browser expected. React noticed the mismatch, threw the page away and redrew it, and the redraw wiped the class that switches all motion on. One missing marker, and the whole site went still.

The fix was small: draw that marker only in the browser, and put the settings back if a redraw ever happens. What stayed with me is the habit: test the built site under the conditions it really runs in, and break it on purpose to see what survives.

## Phones get their own home page

![Phone](screens/phone.webp)

The long 3D story suits a large screen. On a phone you swipe pouches, tear one open, rub a kiwi until it is dried, and tilt a tray of pieces. Each gesture also has a button. Visitors who ask their device for less motion get the same story as still pictures.

## What I would do next

- Connect a real courier, so the steps move without a person.
- Email customers when their parcel leaves.
- Arabic, with the layout mirrored. All text already lives in one file.
