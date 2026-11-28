"use client";

import { useEffect, useState } from "react";

type Product = {
  id: string;
  name: string;
  description: string;
  status: "preview" | "active";
  imageUrl: string | null;
  variants: Array<{ id: string; name: string; priceCents: number; stock: number }>;
};

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

export default function Store() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [fulfillment, setFulfillment] = useState<"shipping" | "pickup">("shipping");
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
        body: JSON.stringify({ variantId, quantity: 1, fulfillmentMethod: fulfillment }),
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
        {message && <p role="status" className="mt-8 rounded-lg bg-[#e9eddf] px-5 py-4 text-sm">{message}</p>}
        <div className="mt-12 grid gap-7 md:grid-cols-2">
          {products.map((product) => {
            const variant = product.variants.find((item) => item.id === selected[product.id]) || product.variants[0];
            const purchasable = product.status === "active" && variant && variant.stock > 0 && variant.priceCents > 0;
            return <article key={product.id} className="overflow-hidden rounded-xl border border-[#d9ddd2] bg-[#fffdf7]">
              <div className="grid min-h-72 place-items-center bg-[#dce4d7] p-10">
                {product.imageUrl ? <img className="max-h-64 max-w-full object-contain" src={product.imageUrl} alt="" /> : <div className="rotate-[-6deg] rounded-2xl bg-[#26372b] p-4 shadow-2xl"><div className="rounded-md bg-[#123d2b] px-10 py-12 text-center text-[#e6edce]"><small className="tracking-[.2em]">YOUR FAVORITE PARK</small><strong className="block text-6xl">35<span className="ml-1 text-xs">min</span></strong><small>A LITTLE CLOSER TO THE MAGIC</small></div></div>}
              </div>
              <div className="p-7">
                <div className="flex items-start justify-between gap-4"><div><h2 className="font-serif text-3xl">{product.name}</h2><p className="mt-2 leading-7 text-[#647066]">{product.description}</p></div><span className="whitespace-nowrap rounded-full border border-[#b5c1b4] px-3 py-1 text-[10px] font-bold uppercase">{product.status === "preview" ? "In development" : "Available"}</span></div>
                {product.variants.length > 0 && <label className="mt-6 block text-xs font-semibold">Option<select className="mt-2 w-full rounded-md border border-[#c7cec1] bg-white px-4 py-3" value={variant?.id || ""} onChange={(event) => setSelected({ ...selected, [product.id]: event.target.value })}>{product.variants.map((item) => <option key={item.id} value={item.id}>{item.name}{item.priceCents > 0 ? ` — ${money(item.priceCents)}` : ""}</option>)}</select></label>}
                <fieldset className="mt-5">
                  <legend className="text-xs font-semibold">Fulfillment</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className={`cursor-pointer rounded-md border px-4 py-3 text-center text-xs font-semibold ${fulfillment === "shipping" ? "border-[#234b39] bg-[#e9eddf]" : "border-[#c7cec1]"}`}><input className="sr-only" type="radio" name={`fulfillment-${product.id}`} value="shipping" checked={fulfillment === "shipping"} onChange={() => setFulfillment("shipping")} />Ship to me</label>
                    <label className={`cursor-pointer rounded-md border px-4 py-3 text-center text-xs font-semibold ${fulfillment === "pickup" ? "border-[#234b39] bg-[#e9eddf]" : "border-[#c7cec1]"}`}><input className="sr-only" type="radio" name={`fulfillment-${product.id}`} value="pickup" checked={fulfillment === "pickup"} onChange={() => setFulfillment("pickup")} />Local pickup</label>
                  </div>
                </fieldset>
                <button disabled={!purchasable || busy} onClick={() => checkout(product)} className="mt-6 w-full rounded-md border border-[#234b39] bg-[#234b39] px-5 py-4 text-sm font-semibold text-[#f8f5ee] disabled:cursor-not-allowed disabled:opacity-50">{product.status === "preview" ? "Coming soon" : variant?.stock ? `Secure checkout · ${money(variant.priceCents)}` : "Sold out"}</button>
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
