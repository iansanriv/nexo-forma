"use client";

import { useEffect, useState } from "react";

type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  status: "preview" | "active";
  imageUrl: string | null;
  variants: Array<{ id: string; name: string; priceCents: number; stock: number }>;
};
type PaymentMethods = { stripe: boolean; paypal: boolean };

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const artStyles: Record<string, { background: string; tint: string; kind: string; detail: string }> = {
  "weather-display": { background: "bg-[#dceaf0]", tint: "text-[#28546b]", kind: "64 × 32 WEATHER", detail: "Clock · forecast · scenery" },
  "park-display": { background: "bg-[#f6e6df]", tint: "text-[#985638]", kind: "PARK DAY PROGRAM", detail: "Countdown · rides · trip" },
  "sports-fan": { background: "bg-[#e0e9dc]", tint: "text-[#3b664c]", kind: "GAME DAY SCOREBOARD", detail: "Team colors · score · season" },
  "chicago-trains": { background: "bg-[#ebe9dc]", tint: "text-[#5b6b57]", kind: "STATION BOARD", detail: "Lines · next trains · arrivals" },
  "airport-flight-board": { background: "bg-[#dce4eb]", tint: "text-[#3f5d78]", kind: "FLIGHT BOARD", detail: "Arrivals · departures · gates" },
  "coastal-live-cam": { background: "bg-[#dcece6]", tint: "text-[#3e7361]", kind: "COASTAL CONDITIONS", detail: "Surf · breeze · camera" },
  "printed-lamp": { background: "bg-[#f4e4d7]", tint: "text-[#945a39]", kind: "PRINTED LIGHTING", detail: "Original forms · warm light" },
  "controller-holder": { background: "bg-[#e9e4d9]", tint: "text-[#665b4f]", kind: "PRINTED ACCESSORY", detail: "Original holder concepts" },
};

function ProductArtwork({ product }: { product: Product }) {
  const productNameSlug = product.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const style = artStyles[product.slug] || artStyles[productNameSlug] || { background: "bg-[#e5e8e3]", tint: "text-[#526257]", kind: "NEXO FORMA CONCEPT", detail: "Product details coming soon" };
  return <div className={`grid min-h-64 place-items-center p-8 ${style.background}`}>
    <div className="w-full max-w-sm">
      <div className="flex items-center justify-between text-[10px] font-bold tracking-[.18em]">
        <span className={style.tint}>{style.kind}</span><span className="rounded-full border border-current/30 px-2 py-1">CONCEPT</span>
      </div>
      <div className="mt-8 border-y border-current/15 py-5">
        <strong className={`block font-serif text-4xl leading-none ${style.tint}`}>{product.name}</strong>
        <span className="mt-3 block text-sm text-[#617067]">{style.detail}</span>
      </div>
      <p className="mt-3 text-[10px] tracking-wide text-[#718077]">DESIGN STUDY · NO FINISHED PRODUCT PHOTO YET</p>
    </div>
  </div>;
}

export default function Store() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [fulfillment, setFulfillment] = useState<"shipping" | "pickup">("shipping");
  const [payments, setPayments] = useState<PaymentMethods>({ stripe: false, paypal: false });
  const [paymentMethod, setPaymentMethod] = useState<"stripe" | "paypal">("stripe");
  const [message, setMessage] = useState("Loading the first collection…");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/products", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "The collection could not be loaded.");
        setProducts(body.products || []);
        setMessage("");
      })
      .catch((error) => setMessage(error.message));
    fetch("/api/payment-methods", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((body) => {
        if (!body) return;
        setPayments({ stripe: Boolean(body.stripe), paypal: Boolean(body.paypal) });
        if (!body.stripe && body.paypal) setPaymentMethod("paypal");
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const state = query.get("checkout");
    if (state === "paypal-return") {
      const token = query.get("token") || "";
      window.history.replaceState({}, "", "/shop");
      if (!token) { setMessage("We couldn’t find the PayPal order. Contact us before trying to pay again."); return; }
      setMessage("Confirming your PayPal payment…");
      fetch("/api/paypal-capture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) })
        .then(async (response) => {
          const body = await response.json();
          if (!response.ok) throw new Error(body.error || "PayPal could not confirm the payment.");
          setMessage("Payment received. Your order is confirmed.");
        })
        .catch((error) => setMessage(error instanceof Error ? error.message : "PayPal could not confirm the payment."));
    } else if (state === "paypal-canceled") {
      window.history.replaceState({}, "", "/shop");
      setMessage("PayPal checkout was canceled. You haven’t been charged.");
    } else if (state === "success") {
      setMessage("Thanks for your order. We’re confirming your payment.");
    } else if (state === "canceled") {
      setMessage("Checkout was canceled. You haven’t been charged.");
    }
  }, []);

  async function checkout(product: Product) {
    const variantId = selected[product.id] || product.variants[0]?.id;
    if (!variantId) return setMessage("Choose an available option first.");
    setBusy(true);
    setMessage("Preparing secure checkout…");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId, quantity: 1, fulfillmentMethod: fulfillment, paymentMethod }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Checkout could not be started.");
      window.location.assign(body.url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Checkout could not be started.");
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f8f5ee] text-[#20372c]">
      <div className="bg-[#234b39] px-5 py-3 text-center text-xs tracking-wide text-[#f8f5ee]">The Nexo Forma collection is taking shape.</div>
      <header className="mx-auto flex max-w-7xl items-center justify-between border-b border-[#d9ddd2] px-[6%] py-7">
        <a className="text-2xl font-bold tracking-[-1.5px]" href="/index.html"><img src="/images/nexo-forma-logo-transparent.png" width={58} height={58} alt="" className="mr-3 inline-block object-contain" />nexo forma.</a>
        <a className="rounded-md border border-[#b5c1b4] px-4 py-3 text-xs font-semibold" href="/configure.html">Configure your device ↗</a>
      </header>
      <section className="mx-auto max-w-7xl px-[6%] py-16 sm:py-24">
        <p className="text-[10px] font-bold tracking-[.2em]">THE FIRST DROP</p>
        <h1 className="mt-5 max-w-3xl font-serif text-5xl leading-[1.02] tracking-[-2px] sm:text-7xl">Small objects.<br /><em className="text-[#ae532d]">A little more magic.</em></h1>
        <p className="mt-6 max-w-xl leading-7 text-[#647066]">Explore Nexo Forma displays, lighting, and accessories. Checkout will open only when final hardware, pricing, and fulfillment are ready.</p>
        <a href="/waitlist?source=shop" className="mt-6 inline-block rounded-full bg-[#ae532d] px-6 py-3 text-sm font-semibold text-white">Join the free waitlist ↗</a>
        {message && <p role="status" className="mt-8 rounded-lg bg-[#e9eddf] px-5 py-4 text-sm">{message}</p>}
        <div className="mt-12 grid gap-7 md:grid-cols-2">
          {products.map((product) => {
            const variant = product.variants.find((item) => item.id === selected[product.id]) || product.variants[0];
            const purchasable = product.status === "active" && variant && variant.stock > 0 && variant.priceCents > 0;
            const stockStatus = product.status === "preview" ? "In development" : variant?.stock ? "Available" : "Sold out";
            const aliases: Record<string, string> = { "park-day": "park-display", "printed-lamps": "printed-lamp", "controller-holders": "controller-holder" };
            const nameSlug = product.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
            const interest = artStyles[product.slug] ? product.slug : aliases[nameSlug] || (artStyles[nameSlug] ? nameSlug : "");
            const waitlistUrl = "/waitlist?" + new URLSearchParams({ source: "shop", ...(interest ? { interest } : {}) });
            return <article key={product.id} className="overflow-hidden rounded-xl border border-[#d9ddd2] bg-[#fffdf7]">
              {product.imageUrl ? <div className="grid min-h-64 place-items-center bg-[#eef0e9] p-8"><img className="max-h-64 max-w-full object-contain" src={product.imageUrl} alt={`${product.name} product`} /></div> : <ProductArtwork product={product} />}
              <div className="p-7">
                <div className="flex items-start justify-between gap-4"><div><h2 className="font-serif text-3xl">{product.name}</h2><p className="mt-2 leading-7 text-[#647066]">{product.description}</p></div><span className="whitespace-nowrap rounded-full border border-[#b5c1b4] px-3 py-1 text-[10px] font-bold uppercase">{stockStatus}</span></div>
                {product.status === "active" && product.variants.length > 0 && <label className="mt-6 block text-xs font-semibold">Option<select className="mt-2 w-full rounded-md border border-[#c7cec1] bg-white px-4 py-3" value={variant?.id || ""} onChange={(event) => setSelected({ ...selected, [product.id]: event.target.value })}>{product.variants.map((item) => <option key={item.id} value={item.id}>{item.name}{item.priceCents > 0 ? ` — ${money(item.priceCents)}` : ""}</option>)}</select></label>}
                {product.status === "preview" && <p className="mt-5 text-sm text-[#718077]">Hardware, final details, and pricing are coming later.</p>}
                {purchasable && <fieldset className="mt-5">
                  <legend className="text-xs font-semibold">Fulfillment</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className={`cursor-pointer rounded-md border px-4 py-3 text-center text-xs font-semibold ${fulfillment === "shipping" ? "border-[#234b39] bg-[#e9eddf]" : "border-[#c7cec1]"}`}><input className="sr-only" type="radio" name={`fulfillment-${product.id}`} value="shipping" checked={fulfillment === "shipping"} onChange={() => setFulfillment("shipping")} />Ship to me</label>
                    <label className={`cursor-pointer rounded-md border px-4 py-3 text-center text-xs font-semibold ${fulfillment === "pickup" ? "border-[#234b39] bg-[#e9eddf]" : "border-[#c7cec1]"}`}><input className="sr-only" type="radio" name={`fulfillment-${product.id}`} value="pickup" checked={fulfillment === "pickup"} onChange={() => setFulfillment("pickup")} />Local pickup</label>
                  </div>
                </fieldset>}
                {purchasable && <fieldset className="mt-5">
                  <legend className="text-xs font-semibold">Payment method</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {payments.stripe && <label className={`cursor-pointer rounded-md border px-4 py-3 text-center text-xs font-semibold ${paymentMethod === "stripe" ? "border-[#234b39] bg-[#e9eddf]" : "border-[#c7cec1]"}`}><input className="sr-only" type="radio" name="payment-method" value="stripe" checked={paymentMethod === "stripe"} onChange={() => setPaymentMethod("stripe")} />Card</label>}
                    {payments.paypal && <label className={`cursor-pointer rounded-md border px-4 py-3 text-center text-xs font-semibold ${paymentMethod === "paypal" ? "border-[#234b39] bg-[#e9eddf]" : "border-[#c7cec1]"}`}><input className="sr-only" type="radio" name="payment-method" value="paypal" checked={paymentMethod === "paypal"} onChange={() => setPaymentMethod("paypal")} />PayPal</label>}
                  </div>
                  {!payments.stripe && !payments.paypal && <p className="mt-2 text-sm text-[#718077]">Secure payment setup is being finished.</p>}
                </fieldset>}
                {product.status === "preview" || !variant?.stock ? <a href={waitlistUrl} className="mt-6 block w-full rounded-md border border-[#234b39] bg-[#234b39] px-5 py-4 text-center text-sm font-semibold text-[#f8f5ee]">{product.status === "preview" ? "Join the waitlist" : "Notify me when available"}</a> : <button disabled={!purchasable || busy || (!payments.stripe && !payments.paypal)} onClick={() => checkout(product)} className="mt-6 w-full rounded-md border border-[#234b39] bg-[#234b39] px-5 py-4 text-sm font-semibold text-[#f8f5ee] disabled:cursor-not-allowed disabled:opacity-50">{payments.stripe || payments.paypal ? `Continue · ${money(variant.priceCents)}` : "Checkout setup pending"}</button>}
              </div>
            </article>;
          })}
        </div>
      </section>
      <section aria-labelledby="shop-social-heading" className="border-t border-[#d9ddd2] bg-white px-[6%] py-12">
        <h2 id="shop-social-heading" className="text-2xl font-semibold">Follow the process</h2>
        <p className="mt-3 text-base">New designs and prototype updates. Our social channels are on the way.</p>
        <ul className="mt-6 flex flex-wrap gap-4" aria-label="Upcoming social channels">
          {["Instagram", "TikTok", "Facebook"].map((platform) => <li key={platform} className="rounded-xl border border-[#d9ddd2] px-6 py-4"><span className="font-semibold">{platform}</span><span className="mt-2 block text-sm text-[#647066]">Coming soon</span></li>)}
        </ul>
      </section>
    </main>
  );
}
