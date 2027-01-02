/** All marketing text. A second language is a second file with this same shape. */
export const copy = {
  nav: { shop: "Shop", story: "Our Story", bundles: "Bundles", faq: "FAQ", cta: "Shop now", bag: "Your bag", menu: "Menu" },
  hero: { title: "Real *fruit.* Nothing else.", text: "Crisp freeze-dried fruit for Kuwait and India. No added sugar. No preservatives.", hint: "Tap a pouch, or scroll to explore" },
  meet: {
    title: "Sealed for *crunch.*", text: "One pouch, one job: keep the air out and the crunch in.", tap: "Tap to open",
    notes: [
      { title: "100% real fruit", text: "Fruit is the whole ingredient list." },
      { title: "No added sugar", text: "Just the sweetness it grew with." },
      { title: "No preservatives", text: "Dry fruit in a sealed pouch keeps by itself." },
    ],
  },
  burst: { title: "Lightness that *bursts.*", text: "Tear the strip and out it comes. Airy, crunchy pieces with nothing sticky about them." },
  kiwi: {
    title: "Water out. *Flavour in.*", text: "Freeze-drying takes the water and leaves the rest of the fruit where it was.",
    steps: [
      { title: "Freeze", text: "The fruit is frozen solid, so it keeps its shape." },
      { title: "Lift the water", text: "In a vacuum the ice turns straight to vapour. No frying, no cooking." },
      { title: "Crunch", text: "What stays is all fruit, and very light." },
    ],
  },
  morph: { title: "Same fruit. *Smarter* form.", text: "In one side juicy, out the other side crunchy.", steps: ["Ripe fruit", "Deep freeze", "Vacuum dry", "Sealed crunchy"] },
  pick: { title: "Pick your flavour.", add: "Add to bag", more: "See details", previous: "Previous flavour", next: "Next flavour" },
  day: {
    title: "Made for your *day.*", text: "No fridge. No mess. No peeling.",
    cards: [
      { title: "For the gym", text: "Light to carry and quick to eat between sets.", image: "/img/gym.webp", alt: "Gym bag and steel bottle on a stone bench", pouch: "kiwi" },
      { title: "At your desk", text: "A clean crunch, and a clean keyboard.", image: "/img/desk.webp", alt: "Laptop, coffee and notebook on a wooden desk", pouch: "apple" },
      { title: "On the go", text: "Drop one in your bag and forget about it until you need it.", image: "/img/go.webp", alt: "Person walking past a stone arch with a tote bag", pouch: "banana" },
    ],
  },
  bundles: { title: "Stock up and *save.*", text: "Can't choose? Good. Take all five.", save: "Save" },
  closing: { title: "Pure crunch. *Delivered.*", text: "To your door in Kuwait and India.", cta: "Shop all flavours" },
  faqTitle: "Questions, answered.",
  faq: [
    { q: "What is inside a pouch?", a: "Fruit. That is the whole list. No added sugar, no oil, no preservatives." },
    { q: "Is it the same as dehydrated fruit?", a: "No. Dehydrated fruit is dried with warm air, which makes it dark and chewy. Freeze-dried fruit is frozen first and dried cold in a vacuum, so it stays light, colourful and crunchy." },
    { q: "Do I need to keep it in the fridge?", a: "No. Keep it in a cool, dry cupboard. The best-before date is printed on every pouch." },
    { q: "How do I keep it crunchy after opening?", a: "Press the zip closed after every handful. Humid air is what softens it, so finish an open pouch within a few days." },
    { q: "Where do you deliver?", a: "Kuwait and India. Choose your country at the top of the page and prices switch to KWD or rupees." },
  ],
  signup: { title: "Join our email list", text: "New flavours and restocks. Nothing else.", label: "Email address", button: "Join", done: "You're in. Talk soon!" },
  bundle: { openAll: "Open all five", hint: "Drag to turn, tap a pouch to open it", previous: "Previous pouch", next: "Next pouch" },
  phone: {
    pick: "Pick your flavour", swipe: "Swipe", tear: "Pull across to tear", rub: "Rub me",
    tearTitle: "Tear it *open.*", tearText: "Drag your finger across the top.", tearTap: "Open it for me", close: "Seal it again",
    water: "{n}% of the water gone", crunch: "All crunch, no water!", freeze: "Freeze it for me", again: "Rub it again",
    trayTitle: "Give it a *tilt.*", trayText: "Tilt your phone, flick a piece, or tap the tray.", allow: "Turn on tilt",
    nextCard: "Next card", home: "Home", track: "Track", bag: "Bag", keep: "Keep looking", view: "View bag",
  },
  shop: { title: "Pure fruit, *six* ways.", text: "Six pouches and two bundles, all real freeze-dried fruit.", filters: { all: "All", fruit: "Pouches", bundles: "Bundles" } },
  story: {
    title: "Real fruit. *Zero* shortcuts.", text: "Veyra started with one simple wish: whole fruit that is light, crisp and ready anywhere, without syrup, oil or anything you can't pronounce.",
    seeHow: "See how it's made", shop: "Shop all flavours",
    science: { title: "Water out. *Flavour* in.", text: "Hot air cooks fruit until it is dark and leathery. Freeze-drying never warms it that far, so the colour, smell and shape stay.",
      steps: [
        { title: "Frozen first", text: "Ripe fruit is cut and frozen solid. The ice holds every cell in place." },
        { title: "Dried cold", text: "In a vacuum, ice skips being water and leaves as vapour." },
        { title: "Sealed fast", text: "Dry fruit loves to soak up humidity, so it goes straight into a foil pouch." },
      ] },
    morph: { title: "From orchard to *crunch.*", text: "Nothing goes in along the way. The only thing that leaves is water." },
    facts: [
      { value: 1, unit: "", title: "Ingredient", text: "Fruit, in every single-fruit pouch." },
      { value: 0, unit: "g", title: "Added sugar", text: "All the sweetness is the fruit's own." },
      { value: 5, unit: "", title: "Fruits", text: "Mango, apple, kiwi, pineapple, banana." },
      { value: 2, unit: "", title: "Countries", text: "Kuwait and India, each with its own prices." },
    ],
    markets: { title: "One crunch, two homes.", cards: [
      { title: "Kuwait", text: "Priced in Kuwaiti dinar and packed for summers that would melt anything else." },
      { title: "India", text: "Priced in rupees and sealed tight against the monsoon." },
    ] },
  },
  product: { also: "You may also like", add: "Add to bag", addShort: "Add", soldOut: "Sold out", few: "Only {n} left", ingredients: "Ingredients", sugar: "Added sugar", weight: "Net weight", inside: "Inside", drag: "Drag to spin", open: "Open the pouch", close: "Close the pouch", front: "Front", back: "Back", zoom: "Zoom" },
  cart: { title: "Your bag.", empty: "Your bag is empty. It would like some mango.", browse: "Browse flavours", summary: "Order summary", subtotal: "Subtotal", delivery: "Delivery", total: "Total", checkout: "Go to checkout", free: "Free", away: "Add {n} more for free delivery", unlocked: "You have free delivery!", remove: "Remove", short: "Only {n} left. Lower the quantity to continue." },
  checkout: {
    title: "Almost *crunch* time.", contact: "Who is it for?", address: "Where should it go?", payment: "Payment", optional: "optional",
    payNote: "No card details are asked for and no money is taken.", place: "Place demo order", placing: "Packing your order…",
    fix: "Please check the highlighted fields.", back: "Back to your bag", other: "Delivering somewhere else? Change the country at the top of the page.",
    saved: "We keep these details with your order.",
    demoTitle: "This is a demo shop.", demo: "Nothing will be delivered, so please use a made-up name, number and address. Your email is only needed if you want to find the order again.",
    save: "Save these details to my profile", member: "Been here before?",
    pay: "Pay {n}", checking: "Checking your payment…",
    payTest: "Razorpay opens in test mode, so no real money moves. Use the test card 4100 2800 0000 1007 with any future date and any CVV. Never type a real card here.",
    closed: "You closed the payment window. Your pouches are held for 15 minutes, so you can press the button to try again.", noWindow: "The payment window didn't open. Check your connection, or pause your ad blocker, and try again.",
    refunded: "Your pouches sold out before the payment arrived, so it is being refunded in full.", pending: "Your payment went through and we're still confirming it. Please don't pay again. Look up order {n} with your email in a minute.",
    problem: {
      late: "Your 15 minutes ran out. Press the button again to start a fresh payment.",
      gone: "Something in your bag is no longer sold. Please check your bag.", price: "A price just changed. Please check the new total and try again.",
      busy: "That's a lot of orders in one hour. Please try again a little later.", short: "Only {n} left of {name}. Please change your bag.", out: "{name} just sold out. Please take it out of your bag.",
    },
  },
  confirmed: { title: "It's in the *bag!*", text: "Thank you, {name}. Your demo order is saved.", number: "Order number", to: "Going to", track: "Track this order", more: "Keep browsing", none: "No order here yet." },
  track: {
    title: "Where's my *fruit?*", text: "Type your order number to follow your pouches home.", label: "Order number", placeholder: "VY-ABC123", button: "Find my order", missing: "We can't find an order with that number and email. Check both and try again.", elsewhere: "That order isn't in this browser. Type the email you ordered with and we'll look it up.", looking: "Looking…",
    recent: "Your orders", courier: "Sent with", code: "tracking number", cancelled: "This order was cancelled. Anything you paid is on its way back to you.", states: ["We've got your order.", "Your pouches are packed and ready.", "Your fruit is on the road.", "Delivered. Happy crunching!"],
  },
  account: {
    title: "Hello *again.*", signin: "Sign in", signinText: "Welcome back. Your orders and address are waiting.", tabs: "Sign in or sign up", signup: "Sign up", signupText: "Save your address, and see your orders on any device.",
    password: "Password", newPassword: "New password", currentPassword: "Current password", rule: "At least 8 characters.", showPassword: "Show password", hidePassword: "Hide password", keep: "Keep me signed in on this device", forgot: "Forgot password?",
    create: "Create account", forgotTitle: "New password", forgotText: "Type your email and we'll send you a code to set a new password.", send: "Send code", backToSignin: "Back to sign in", finish: "Finish signing up", setPassword: "Save new password", signingIn: "Signing in…",
    noMatch: "That email and password don't match.", tries: "Too many tries. Please wait 15 minutes, or set a new password.", noName: "Enter your name.", short: "Use at least 8 characters.", common: "That password is too easy to guess. Please choose another.", wrongPassword: "That password isn't right.",
    security: "Password", change: "Change password", changed: "Password changed. Other devices are signed out.", cancel: "Cancel", closed: "Sign-in isn't ready yet. You can order as a guest, no account needed.",
    sending: "Sending…", sent: "We sent an email to {email}. If it isn't there in a minute, look in spam.", sentReset: "If {email} has an account, a code is on its way. Look in spam if it isn't there in a minute.", codeTitle: "Check your email", code: "6-digit code", checking: "Checking…", resend: "Send a new code", other: "Use another email",
    wrong: "That code isn't right. Please check it and try again.", expired: "That code no longer works. Please ask for a new one.", slow: "That's a lot of codes. Please wait 15 minutes and try again.", again2: "You've been signed out. Please sign in again.",
    hello: "Hi, {name}", helloNew: "You're signed in", out: "Sign out", details: "Your details", detailsText: "We fill these in for you at checkout. You can keep one address for each country.", save: "Save details", saving: "Saving…", savedDetails: "Saved. Checkout is now faster.",
    review: "Review", reviewed: "Reviewed", reviewOf: "How was it?", starsLabel: "Stars", reviewBody: "Your review", reviewSend: "Send review", reviewThanks: "Thank you! It appears in the shop once we've read it.", reviewTwice: "You've already reviewed this one.", reviewNo: "You can review a product once it has been delivered.", pickStars: "Choose how many stars.", reviewShort: "Please write a few more words.", reviewLong: "Please keep it under 600 characters.", reviewPublic: "Shown with your first name and one letter of your last name.",
    remove: "Delete my profile", removeText: "This deletes your name, phone numbers, saved addresses and reviews, and signs you out everywhere. Type your password to confirm. Your past orders stay in the shop's records.", removeYes: "Yes, delete it", removeNo: "Keep it", loading: "Getting your things…",
    orders: "Your orders", none: "No orders yet. The first pouch is the best one.", guest: "Orders made in this browser. Sign in to see all of yours on any device.", again: "Order again", added: "Added to your bag", view: "Track", clear: "Remove orders from this browser",
  },
  search: { title: "Search", placeholder: "Mango, crunchy, bundle…", none: "Nothing matches “{q}”. Try a fruit.", close: "Close search" },
  problem: { title: "That got a bit *squashed.*", text: "Something went wrong on this page. Your bag is safe.", again: "Try again" },
  contact: { title: "Say hello", name: "Name", email: "Email", message: "Message", button: "Send message", done: "Thank you! Your message has arrived." },
  reviews: {
    title: "What people say.", homeTitle: "Fresh from the pouch.", homeText: "Written by people who ordered.", of: "out of 5 stars", from: "from", one: "review", many: "reviews", on: "on",
    sample: "Sample", none: "No reviews yet.", samples: "These are samples written for this demo shop. Real reviews will take their place.",
  },
  form: {
    slow: "That's a lot at once. Please try again in an hour.", invalid: "Please check the highlighted fields.", email: "Please enter a valid email address.", closed: "This form opens when the shop goes live.", failed: "Something went wrong. Please try again." },
  notFound: { title: "This page got *eaten.*", text: "Nothing but crumbs here. The fruit is this way.", cta: "Back to the shop" },
  footer: { line: "Real freeze-dried fruit. No added sugar.", shop: "Shop", all: "All flavours", story: "Story", how: "How it's made", help: "Help", track: "Track an order", account: "Your account", regions: "Country", note: "A portfolio project. Prices and stock are samples." },
} as const;

/** Sample policies, written for a portfolio project. A real shop needs its own, checked by a lawyer. */
export const policies = {
  delivery: { title: "Delivery", intro: "How orders would reach you in Kuwait and India.", sections: [
    { title: "Where we deliver", text: "Kuwait and India. Every order ships within one country, with prices in that country's currency." },
    { title: "What it costs", text: "The delivery price is shown in your bag before you order. Bigger orders are delivered free, and the bag shows how close you are." },
    { title: "Following your order", text: "Use your order number on the tracking page. This is a demo shop, so the courier steps there are simulated." },
  ] },
  returns: { title: "Returns and refunds", intro: "What happens if something isn't right.", sections: [
    { title: "Damaged or wrong pouches", text: "Send us a message with your order number and a photo, and we would replace the pouch or refund it." },
    { title: "Opened pouches", text: "This is food, so an opened pouch can't be returned unless something is wrong with it." },
    { title: "Refunds", text: "Refunds go back to the way you paid. No real payments are taken on this demo shop." },
  ] },
  privacy: { title: "Privacy", intro: "What this website keeps, in plain words.", sections: [
    { title: "In your browser", text: "Your country choice is kept in a cookie, and if you sign in, so is your sign-in for 30 days. Your bag is kept in your browser's storage, and so is a copy of your orders so that this browser can show them to you." },
    { title: "What you send us", text: "When you place a demo order we keep your name, phone number, email, address and what you ordered in our database. Payments happen in Razorpay's own window, so we never see a card number. If you make an account, we also keep your saved details and a scrambled form of your password that nobody can read, and Brevo sends you our emails. We also email you about your order. A review is shown with your first name and the first letter of your last name. If you join the email list or send a message, we keep what you typed in our database so that we can write back to you. Only the owner of the shop can open it." },
    { title: "What we don't do", text: "No ads, no tracking cookies, and no selling of your details." },
    { title: "Removing it", text: "Delete your profile or clear this browser's orders on the account page, or clear this website's data in your browser. To have your details taken out of an order, or a message or your email deleted, write to us and we'll remove them for good." },
  ] },
  terms: { title: "Terms", intro: "The short version.", sections: [
    { title: "A portfolio project", text: "Veyra is shown here as a portfolio project. Products, prices, stock and orders are samples. Nothing is sold, and no money is taken." },
    { title: "Pictures and words", text: "The pouches, 3D fruit and text on this site were made for Veyra. Please ask before using them somewhere else." },
    { title: "Using the site", text: "Please don't try to break it, and use made-up details in the demo checkout." },
  ] },
} as const;
export type PolicyName = keyof typeof policies;
