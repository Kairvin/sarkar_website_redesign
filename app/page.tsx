'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ArrowRight, ArrowLeft, Minus, Plus, ShoppingBag, Droplets, Flower2, Truck, RotateCcw, X, Check } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import BottleScene, { type BottleSceneHandle } from './bottle-scene';
import FlyToBag, { type FlyToBagHandle } from './fly-to-bag';
import { products, type ProductKey, money, type Cart, readCart, cartUrl } from './products';

function ProductCopyContent({
  product: p,
  quantity,
  onQuantityChange,
  onAdd,
  switching,
  productKey,
}: {
  product: typeof products[ProductKey];
  quantity: number;
  onQuantityChange: (fn: (q: number) => number) => void;
  onAdd: (rect?: DOMRect) => void;
  switching: boolean;
  productKey: ProductKey;
}) {
  return (
    <>
      <div className="breadcrumb"><a href="#product">The collection</a><span>/</span><span>{p.name}</span></div>
      <div className="edition"><span className="tiny-cross">✣</span> A fragrance by Bhuvan Bam</div>
      <h1>{p.name}</h1>
      <p className="character">{p.character}</p>
      <p className="description">{p.description}</p>
      <div className="scent-signature"><span>{p.family}</span><i /><span>Unisex parfum</span></div>
      <Tabs defaultValue="notes" key={productKey} className="details-tabs">
        <TabsList variant="line" className="detail-tabs-list">
          <TabsTrigger value="notes">Fragrance notes</TabsTrigger>
          <TabsTrigger value="ritual">The ritual</TabsTrigger>
          <TabsTrigger value="details">Details</TabsTrigger>
        </TabsList>
        <TabsContent value="notes">
          <div className="notes-grid">
            <div><span>Opening</span><p>{p.notes[0]}</p></div>
            <div><span>Heart</span><p>{p.notes[1]}</p></div>
            <div><span>Trail</span><p>{p.notes[2]}</p></div>
          </div>
        </TabsContent>
        <TabsContent value="ritual"><p className="tab-paragraph">{p.occasion}. Spray 15–20 cm from your pulse points. Let the fragrance settle naturally on your skin.</p></TabsContent>
        <TabsContent value="details"><p className="tab-paragraph">100 ml / 3.38 fl. oz. Parfum with 25% oil concentration. Formulated in France. Made in India.</p></TabsContent>
      </Tabs>
      <div className="purchase-summary">
        <div className="purchase-options">
          <div className="size-choice"><span>100 ml</span><span>Parfum</span><Check size={14} /></div>
          <div className="quantity" aria-label="Quantity">
            <button onClick={() => onQuantityChange(q => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label="Decrease quantity"><Minus size={14} /></button>
            <output aria-live="polite">{quantity}</output>
            <button onClick={() => onQuantityChange(q => Math.min(99, q + 1))} disabled={quantity >= 99} aria-label="Increase quantity"><Plus size={14} /></button>
          </div>
        </div>
        <div className="price"><strong>{money(p.price)}</strong><span>Inclusive of all taxes</span></div>
      </div>
      <div className="purchase-actions">
        <button className="add-button" onClick={e => onAdd(e.currentTarget.getBoundingClientRect())} disabled={switching}>
          <span className="btn-label">Add to bag</span>
          <span className="btn-icon-wrap"><Plus size={18} /></span>
        </button>
        <a className="buy-button" aria-disabled={switching} onClick={event => { if (switching) event.preventDefault(); }} href={cartUrl({ [productKey]: quantity })} target="_blank" rel="noreferrer">
          <span className="btn-label">Buy now</span>
          <span className="btn-icon-wrap"><ArrowUpRight size={17} /></span>
        </a>
      </div>
      <p className="shipping"><Truck size={14} /> Ships within 24–36 hours <span>Secure checkout at Sarkar</span></p>
    </>
  );
}

export default function Home() {
  const [selected, setSelected] = useState<ProductKey>('orion');
  const [baseTheme, setBaseTheme] = useState<ProductKey>('orion');
  const [incomingTheme, setIncomingTheme] = useState<ProductKey | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [cart, setCart] = useState<Cart>({});
  const [bagOpen, setBagOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const [notice, setNotice] = useState('');
  const [ready, setReady] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [bagBumping, setBagBumping] = useState(false);
  const [countPopping, setCountPopping] = useState(false);

  const flyRef = useRef<FlyToBagHandle>(null);
  const bagButtonRef = useRef<HTMLButtonElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BottleSceneHandle>(null);
  const selectedRef = useRef<ProductKey>('orion');
  const switchLock = useRef(false);
  selectedRef.current = selected;

  const p = products[selected];
  const keys = Object.keys(products) as ProductKey[];
  const index = keys.indexOf(selected);

  const count = Object.values(cart).reduce((a, b) => a + (b || 0), 0);
  const subtotal = Object.entries(cart).reduce((sum, [key, q]) => sum + products[key as ProductKey].price * (q || 0), 0);
  useEffect(() => {
    setCart(readCart());
    const key = new URLSearchParams(location.search).get('fragrance');
    if (key && key in products) {
      setSelected(key as ProductKey);
      setBaseTheme(key as ProductKey);
    }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem('sarkar-concept-bag', JSON.stringify(cart)); } catch {} }, [cart, ready]);

  async function choose(key: ProductKey, direction: 1 | -1 = 1) {
    if (switchLock.current || key === selectedRef.current) return;
    switchLock.current = true;
    setSwitching(true);
    setOpened(false);

    // 1. Immediately launch 3D bottle slide with zero lag
    const bottleTransition = sceneRef.current?.transitionTo(key, direction);

    // 2. Smoothly flow current text rightward into complete fade-out
    if (copyRef.current) {
      const flowOut = copyRef.current.animate(
        [
          { opacity: 1, transform: 'translateX(0px)', filter: 'blur(0px)' },
          { opacity: 0, transform: 'translateX(40px)', filter: 'blur(6px)' }
        ],
        { duration: 200, easing: 'cubic-bezier(0.4, 0, 0.7, 1)', fill: 'forwards' }
      );
      await flowOut.finished.catch(() => {});
      if (copyRef.current) {
        copyRef.current.style.opacity = '0';
      }
      flowOut.cancel();
    }

    // 3. Switch data while completely hidden - zero overlap possible
    setSelected(key);
    setIncomingTheme(key);
    setQuantity(1);
    setNotice('');

    const url = new URL(location.href);
    url.searchParams.set('fragrance', key);
    history.replaceState(null, '', url);

    // 4. Smoothly flow new text rightward into resting position
    requestAnimationFrame(() => {
      if (copyRef.current) {
        const flowIn = copyRef.current.animate(
          [
            { opacity: 0, transform: 'translateX(-40px)', filter: 'blur(6px)' },
            { opacity: 1, transform: 'translateX(0px)', filter: 'blur(0px)' }
          ],
          { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }
        );
        flowIn.finished
          .then(() => {
            flowIn.cancel();
            if (copyRef.current) {
              copyRef.current.style.opacity = '';
              copyRef.current.style.transform = '';
              copyRef.current.style.filter = '';
            }
          })
          .catch(() => {});
      }
    });

    // 5. Match the 950ms luxury slide & bloom choreo
    const animationDelay = new Promise(resolve => setTimeout(resolve, 950));

    try {
      await Promise.all([bottleTransition, animationDelay]);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setNotice('This fragrance could not load. Please try again.');
      }
    } finally {
      if (copyRef.current) {
        copyRef.current.style.opacity = '';
        copyRef.current.style.transform = '';
        copyRef.current.style.filter = '';
      }
      setBaseTheme(key);
      setIncomingTheme(null);
      setSwitching(false);
      switchLock.current = false;
    }
  }
  function add(btnRect?: DOMRect) {
    const targetProduct = selected;
    const addedQty = quantity;

    if (btnRect && bagButtonRef.current && flyRef.current) {
      const bagRect = bagButtonRef.current.getBoundingClientRect();
      flyRef.current.fly(btnRect, bagRect, targetProduct, () => {
        setCart(c => ({ ...c, [targetProduct]: Math.min(99, (c[targetProduct] || 0) + addedQty) }));
        setNotice(`${addedQty === 1 ? products[targetProduct].name : addedQty + ' × ' + products[targetProduct].name} added to your bag`);
        setBagBumping(true);
        setCountPopping(true);
        setTimeout(() => setBagBumping(false), 600);
        setTimeout(() => setCountPopping(false), 600);

        setTimeout(() => {
          setBagOpen(true);
        }, 300);
      });
    } else {
      setCart(c => ({ ...c, [targetProduct]: Math.min(99, (c[targetProduct] || 0) + addedQty) }));
      setNotice(`${addedQty === 1 ? p.name : addedQty + ' × ' + p.name} added to your bag`);
      setBagOpen(true);
    }
  }
  function adjust(key: ProductKey, delta: number) {
    setCart(c => {
      const n = { ...c };
      n[key] = Math.min(99, Math.max(0, (n[key] || 0) + delta));
      if (!n[key]) delete n[key];
      return n;
    });
  }
  useEffect(() => {
    const context = (document as Document & { modelContext?: { registerTool: (tool: unknown, options: unknown) => void } }).modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    try {
      context.registerTool(
        {
          name: 'select_fragrance',
          description: 'Display a Sarkar fragrance on the concept page. Does not purchase anything.',
          inputSchema: { type: 'object', properties: { fragrance: { type: 'string', enum: Object.keys(products) } }, required: ['fragrance'], additionalProperties: false },
          annotations: { readOnlyHint: false },
          execute: async (input: unknown) => {
            const key = (input as { fragrance?: string })?.fragrance;
            if (!key || !Object.hasOwn(products, key)) throw new Error('Choose orion, noble, regal, or throne.');
            await choose(key as ProductKey);
            return { fragrance: key, price: products[key as ProductKey].price };
          }
        },
        { signal: lifecycle.signal }
      );
    } catch {}
    return () => lifecycle.abort();
  }, []);
  return <main className={`atelier theme-${selected}`}>
    <FlyToBag ref={flyRef} />
    <a href="#product" className="skip-link">Skip to fragrance</a>
    <div className="atmosphere" aria-hidden="true">
      <div className={`atmosphere-layer atmosphere-base theme-${baseTheme}`} />
      {incomingTheme && (
        <div className={`atmosphere-layer atmosphere-incoming theme-${incomingTheme}`} key={incomingTheme} />
      )}
    </div>
    <header className="site-header">
      <a className="wordmark" href="/" aria-label="Sarkar home">SARKAR<span>THE ONE & ONLY</span></a>
      <nav aria-label="Main navigation">
        <a href="#product" className="nav-selected">The collection</a>
        <a href="https://www.sarkar.store/pages/know-sarkar" target="_blank" rel="noreferrer">Our story <ArrowUpRight size={13} /></a>
      </nav>
      <button
        ref={bagButtonRef}
        className={`bag-button ${bagBumping ? 'bag-bump' : ''}`}
        onClick={() => setBagOpen(true)}
        aria-label={`Shopping bag, ${count} items`}
      >
        <ShoppingBag size={18} strokeWidth={1.4} /><span>Bag</span>
        <span className={`bag-count ${countPopping ? 'count-pop' : ''}`}>{count}</span>
      </button>
    </header>
    <section className="product-stage" id="product" aria-label={`${p.name} perfume`}>
      <div className="product-copy" ref={copyRef} aria-busy={switching}>
        <ProductCopyContent
          product={p}
          quantity={quantity}
          onQuantityChange={setQuantity}
          onAdd={add}
          switching={switching}
          productKey={selected}
        />
      </div>
      <div className="product-visual">
        <div className="visual-caption"><span>THE ONE & ONLY</span><span>100 ml / 3.38 fl. oz.</span></div>
        <BottleScene ref={sceneRef} product={selected} opened={opened} onOpenedChange={setOpened} />
        <button
          className="fragrance-arrow fragrance-arrow-left"
          aria-label={`Previous fragrance: ${products[keys[(index + keys.length - 1) % keys.length]].name}`}
          disabled={switching}
          onClick={() => void choose(keys[(index + keys.length - 1) % keys.length], -1)}
        >
          <ArrowLeft size={22} strokeWidth={1.4} />
        </button>
        <button
          className="fragrance-arrow fragrance-arrow-right"
          aria-label={`Next fragrance: ${products[keys[(index + 1) % keys.length]].name}`}
          disabled={switching}
          onClick={() => void choose(keys[(index + 1) % keys.length], 1)}
        >
          <ArrowRight size={22} strokeWidth={1.4} />
        </button>
        <div className="scene-controls">
          <button className="interaction-hint" onClick={() => setOpened(o => !o)} aria-pressed={opened}>
            <span className="interaction-ring" />{opened ? 'Return to the pedestal' : 'Move closer. Make your move.'}<ArrowUpRight size={14} />
          </button>
          <button className="reset-button" onClick={() => { setOpened(false); window.dispatchEvent(new Event('sarkar-reset')); }} aria-label="Reset bottle view">
            <RotateCcw size={15} />
          </button>
        </div>
      </div>
    </section>
    <footer className="product-footer"><span><Droplets size={16} strokeWidth={1.3}/>25% oil concentration</span><span><Flower2 size={16} strokeWidth={1.3}/>Cruelty free</span><span><span className="france-flag"/>Formulated in France</span><a href="https://www.sarkar.store/" target="_blank" rel="noreferrer">Explore the house <ArrowRight size={14}/></a></footer>
    <div className="sr-only" role="status" aria-live="polite">{notice}</div>
    <Sheet open={bagOpen} onOpenChange={setBagOpen}>
      <SheetContent className={`cart-sheet theme-${selected}`} showCloseButton={false}>
        <div className="cart-heading"><SheetTitle>Your bag <span>({count})</span></SheetTitle><button onClick={()=>setBagOpen(false)} aria-label="Close bag"><X size={22}/></button></div>
      <SheetDescription>Find your signature. Leave an impression.</SheetDescription>
      {count===0?<div className="empty-bag"><ShoppingBag size={40} strokeWidth={1}/><h2>Your next signature awaits.</h2><button className="add-button" onClick={()=>setBagOpen(false)}>Explore the collection</button></div>:<>
        <div className="cart-items">{Object.entries(cart).map(([key,q])=>{const item=products[key as ProductKey];return <div className="cart-item" key={key}><div className={`cart-photo theme-${key}`}><img src={`/models/${key}-studio.png`} alt={`${item.name} bottle`}/></div><div className="cart-item-info"><h3>{item.name}</h3><p>Parfum / 100 ml</p><div className="cart-item-bottom"><div className="quantity"><button aria-label={`Remove one ${item.name}`} onClick={()=>adjust(key as ProductKey,-1)}><Minus size={12}/></button><output>{q}</output><button aria-label={`Add one ${item.name}`} onClick={()=>adjust(key as ProductKey,1)} disabled={(q||0)>=99}><Plus size={12}/></button></div><strong>{money(item.price*(q||0))}</strong></div></div></div>})}</div>
        <div className="cart-total"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div><p>Taxes included. Final offers and shipping are calculated by Sarkar at checkout.</p><a className="add-button" href={cartUrl(cart)} target="_blank" rel="noreferrer">Continue to Sarkar checkout <ArrowUpRight size={17}/></a><p className="cart-disclosure">Your selection is saved on this device. Checkout opens the official Sarkar store.</p></div>
      </>}
    </SheetContent></Sheet>
  </main>
}
