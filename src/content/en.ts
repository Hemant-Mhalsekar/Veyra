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
  signup: { title: "Join our email list", text: "New flavours and restocks. Nothing else.", label: "Email address", button: "Sign up", done: "You're in. Talk soon!" },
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
  cart: { title: "Your bag.", empty: "Your bag is empty. It would like some mango.", browse: "Browse flavours", summary: "Order summary", subtotal: "Subtotal", delivery: "Delivery", deliveryNote: "Worked out at checkout", checkout: "Checkout opens soon", checkoutNote: "Payments are the next part of the shop to be built. Your bag stays saved here.", remove: "Remove", short: "Only {n} left. Lower the quantity to continue." },
  contact: { title: "Say hello", name: "Name", email: "Email", message: "Message", button: "Send message", done: "Thank you! Your message has arrived." },
  form: { invalid: "Please check the highlighted fields.", email: "Please enter a valid email address.", closed: "This form opens when the shop goes live.", failed: "Something went wrong. Please try again." },
  notFound: { title: "This page got *eaten.*", text: "Nothing but crumbs here. The fruit is this way.", cta: "Back to the shop" },
  footer: { line: "Real freeze-dried fruit. No added sugar.", shop: "Shop", all: "All flavours", story: "Story", how: "How it's made", regions: "Country", note: "A portfolio project. Prices and stock are samples." },
} as const;
