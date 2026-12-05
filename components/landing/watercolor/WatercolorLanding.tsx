"use client";

/* eslint-disable @next/next/no-img-element -- the design's CSS sizes these images directly; sources are already resized via assets.ts */
import Link from "next/link";
import { useEffect, useRef } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { SiteNav, SiteFooter, fraunces, cssVars } from "./SiteChrome";
import { IMG, SCOPE_PHOTO, runtimeAsset } from "./assets";
import { createSandbox } from "./sandbox";
import { run } from "./runtime";
import INDIA from "./india.json";
import "./watercolor.css";

// lottie-web reads `document` on import, so it can't load during the server render; fetch it as soon as this module runs in the browser
const lottieReady = typeof window === "undefined" ? null : import("lottie-web").then((m) => m.default);

/** Solutions section: one photo panel per solution, each linking to its own page (mirrors designs/watercolor-landing.html). */
const SOLUTIONS = [
    {
        id: "cbam",
        name: "CBAM",
        note: "EU carbon border reporting",
        color: "var(--indigo)",
        href: "/cbam",
        img: SCOPE_PHOTO[3],
        alt: "A container freight train running through a forested valley",
        lede: "Installation-level embedded-emissions data for your EU buyers, verified and audit-ready, so your shipments aren't priced on punitive default values.",
        points: ["Data ingestion", "Emissions logic", "Third-party audit", "Share with buyers"],
    },
    {
        id: "brsr",
        name: "BRSR",
        note: "SEBI sustainability disclosures",
        color: "var(--ochre)",
        href: "/brsr-reporting",
        img: SCOPE_PHOTO[2],
        alt: "High-voltage transmission pylons carrying power lines across a field",
        lede: "The complete SEBI Business Responsibility and Sustainability Report: general disclosures, policies and all nine principles, with Principle 6 compiled from the activity data your teams already record.",
        points: ["Energy", "Water", "Waste", "Air"],
    },
    {
        id: "ghg",
        name: "GHG Accounting",
        note: "Scope 1, 2 and 3 inventory",
        color: "var(--moss)",
        href: "/ghg-accounting",
        img: SCOPE_PHOTO[1],
        alt: "A boiler house with two red-and-white chimneys venting steam",
        lede: "Audit-ready accounting under the GHG Protocol Corporate and Scope 3 Standards: direct combustion and process emissions, purchased electricity, heat and steam, and the full value chain.",
        points: ["Scope 1 · Direct", "Scope 2 · Indirect electricity", "Scope 3 · All 15 categories"],
    },
];

const INSIGHT_HREF = "/insights/why-reliable-esg-reporting-requires-systems-not-prompts";


/* React StrictMode (dev) mounts, unmounts and remounts effects on the same DOM. The script can't be re-run on
   markup it has already transformed, so a cleanup is deferred one tick and cancelled if the remount follows.
   Kept on globalThis so a dev hot reload of this module doesn't forget the running script and start a second copy. */
type Mounted = WeakMap<HTMLElement, { dispose: () => void; pending: number }>;
const g = globalThis as { __wlMounted?: Mounted };
const mounted: Mounted = (g.__wlMounted ??= new WeakMap());

function start(root: HTMLElement) {
    const { env, dispose } = createSandbox(root);
    const html = document.documentElement;
    let smooth: Lenis | null = null; // set once Lenis exists, so closing the loader can resume it
    let stopped = false;
    // the page's own effects (runtime.js, the hero video) wait for the loader's 100% moment: started earlier, their set-up work
    // stalls the loader's frames; at 100% only the leaf and the breath are running, and those are composited (performance)
    let pageGo = () => {};
    const pageReady = new Promise<void>((r) => (pageGo = r));
    // Loader (the design's "Loader" block, which the port leaves out of runtime.js): the GreenLedger mark builds itself from its real
    // parts while the page loads. It runs here at mount rather than inside run(), which waits for lottie, so it tracks loading from the
    // first frame. It follows the fonts and the hero video, shows at least 2.8s and at most 6s, once per visit (sessionStorage;
    // ?loader replays it); Esc skips. The page underneath stays locked until it closes.
    const loader = root.querySelector<HTMLElement>("#loader");
    let loaderOpen = false;
    if (loader) {
        const KEY = "gl_loader_seen";
        const q = new URLSearchParams(location.search);
        let seen = false;
        try {
            seen = sessionStorage.getItem(KEY) === "1";
        } catch {}
        if (q.has("nointro") || (seen && !q.has("loader"))) {
            loader.remove();
            pageGo();
        } else {
            loaderOpen = true;
            html.style.overflow = "hidden";
            root.classList.add("ld-on"); // hides the page beneath until the sheet starts closing
            loader.classList.add("go"); // the opening choreography starts now that the page is interactive, so it never freezes mid-way
            const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
            const num = loader.querySelector<HTMLElement>("#ldNum")!;
            const mark = loader.querySelector<HTMLElement>(".ld-mark")!;
            const t0 = performance.now(),
                MIN = 2800,
                MAX = 6000;
            let done = 0,
                ready = false,
                shown = 0,
                closing = false,
                dots = 0,
                el = 0,
                last = 0;
            const tick = () => {
                if (++done >= 2) ready = true;
            };
            document.fonts.ready.then(tick);
            const hv = root.querySelector<HTMLVideoElement>(".hero video");
            if (hv && hv.readyState < 2) {
                hv.addEventListener("loadeddata", tick, { once: true });
                hv.addEventListener("error", tick, { once: true });
            } else tick();
            // data dots: one per 5% of progress, from a random point around the page into a bar (bar centres in % of the logo frame)
            const BARS = [
                    [36.1, 49.5],
                    [43.3, 42.8],
                    [51.5, 37.6],
                    [59.6, 34.9],
                ],
                COL = ["#7fa58a", "#d9a441", "#9fb9d6", "#c8735a"];
            const spawn = () => {
                const k = dots++ % 4;
                if (reduce) return;
                const d = document.createElement("i");
                d.className = "ld-dot";
                d.style.cssText = `left:${BARS[k][0]}%;top:${BARS[k][1]}%;background:${COL[(k + dots) % 4]}`;
                const a = Math.random() * Math.PI * 2,
                    r = (0.75 + Math.random() * 0.55) * Math.max(innerWidth, innerHeight) * 0.4;
                mark.appendChild(d);
                d.animate(
                    [
                        { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(1.3)`, opacity: 0 },
                        { opacity: 0.95, offset: 0.2 },
                        { transform: "translate(0,0) scale(.35)", opacity: 0.9, offset: 0.9 },
                        { transform: "translate(0,0) scale(0)", opacity: 0 },
                    ],
                    { duration: 1300 + Math.random() * 500, easing: "cubic-bezier(.55,0,.25,1)" },
                ).onfinish = () => d.remove();
            };
            const close = () => {
                if (closing) return;
                closing = true;
                try {
                    sessionStorage.setItem(KEY, "1");
                } catch {}
                loader.style.setProperty("--p", "1");
                num.textContent = "100";
                // the logo lands on the navbar's logo: offset and scale from centre to centre; the sheet's circle closes on the same point
                const to = document.querySelector<HTMLElement>("nav.top .logo img");
                if (to) {
                    const a = mark.getBoundingClientRect(),
                        b = to.getBoundingClientRect(),
                        bx = b.left + b.width / 2,
                        by = b.top + b.height / 2;
                    loader.style.setProperty("--fx", `${bx - (a.left + a.width / 2)}px`);
                    loader.style.setProperty("--fy", `${by - (a.top + a.height / 2)}px`);
                    loader.style.setProperty("--fs", (b.width / a.width).toFixed(3));
                    loader.style.setProperty("--cx", `${bx}px`);
                    loader.style.setProperty("--cyc", `${by}px`);
                    // the exit disc (shrunk on the compositor) is centred there and reaches the farthest corner
                    loader.style.setProperty("--r2", `${2 * Math.hypot(Math.max(bx, innerWidth - bx), Math.max(by, innerHeight - by)) + 2}px`);
                }
                loader.classList.add("out");
                root.classList.remove("ld-on");
                pageGo();
                loaderOpen = false;
                html.style.overflow = "";
                smooth?.start();
                env.setTimeout(() => loader.remove(), 1800);
            };
            env.addEventListener("keydown", (e: Event) => {
                if ((e as KeyboardEvent).key === "Escape" && !closing) close();
            });
            const frame = (now: number) => {
                if (closing) return;
                // el counts only time the loader actually animated (each frame adds at most 50ms), so a busy main thread pauses the
                // climb instead of making it jump; the real-time cap (MAX) still ends it
                el += last ? Math.min(now - last, 50) : 16;
                last = now;
                const fin = (ready && el > MIN) || now - t0 > MAX;
                // while loading, creep toward 90% (each finished task lifts the ceiling); once ready, run quickly to 100%
                const target = fin ? 1 : Math.min(0.9, (el / MIN) * 0.9, 0.2 + 0.35 * done + (el / MAX) * 0.3); // never faster than a steady climb over MIN
                shown += (target - shown) * (fin ? 0.07 : 0.035);
                if (reduce) shown = target;
                loader.style.setProperty("--p", shown.toFixed(4));
                num.textContent = String(Math.round(shown * 100));
                const want = Math.floor(shown * 20);
                while (dots < want) spawn();
                if (fin && shown > 0.995) {
                    if (reduce) close();
                    else {
                        loader.classList.add("full");
                        // hand-off, staggered so the loader never stalls: the leaf and the breath start first (composited), the page's
                        // effects start 180ms later, and the page beneath gets its first paint under the still-opaque sheet before the flight
                        env.setTimeout(pageGo, 180);
                        env.setTimeout(() => root.classList.remove("ld-on"), 1000);
                        env.setTimeout(close, 2300);
                    }
                    return;
                }
                env.requestAnimationFrame(frame);
            };
            env.requestAnimationFrame(frame);
        }
    } else pageGo();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // smooth scrolling for this page only; anchors routes the nav's #section links through it, and nested scroll areas
    // (pricing card backs) keep their own scroll. Reduced-motion visitors keep native scrolling.
    const lenis = reduced ? null : new Lenis({ anchors: true, allowNestedScroll: true });
    smooth = lenis;
    if (lenis && loaderOpen) lenis.stop();
    if (lenis) {
        // Lenis's autoRaf ticks every frame forever, which kept the page repainting at display rate (~38% main thread when idle).
        // Run frames only from a scroll input (wheel/touch, or a click that may start an anchor scroll) until Lenis settles.
        let ticking = 0;
        const tick = (t: number) => {
            lenis.raf(t);
            ticking = lenis.isScrolling ? env.requestAnimationFrame(tick) : 0;
        };
        const wake = () => {
            if (!ticking) ticking = env.requestAnimationFrame(tick);
        };
        lenis.on("virtual-scroll", wake);
        env.addEventListener("click", wake, { capture: true, passive: true });
    }
    // hero city video: plays only while the hero is on screen, and stays on its first frame for reduced-motion users
    const city = root.querySelector<HTMLVideoElement>(".hero .paperVid");
    if (city && !reduced) {
        city.muted = true;
        pageReady.then(() => {
            if (!stopped) new env.IntersectionObserver(([e]) => (e.isIntersecting ? city.play().catch(() => {}) : city.pause())).observe(city);
        });
    }
    const mono = getComputedStyle(root).getPropertyValue("--font-jetbrains").trim() || "monospace";
    let lottie: Awaited<NonNullable<typeof lottieReady>> | null = null;
    Promise.all([lottieReady!, pageReady]).then(([l]) => {
        if (stopped) return;
        lottie = l;
        run({ ...env, lottie: l, ASSET: runtimeAsset, MONO: `${mono},monospace`, INDIA });
    });
    return () => {
        stopped = true;
        if (loaderOpen) html.style.overflow = ""; // leaving the page mid-load must not leave the next page unscrollable
        root.classList.remove("ld-on");
        lenis?.destroy();
        dispose();
        lottie?.destroy();
    };
}

export default function WatercolorLanding() {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const root = ref.current!;
        let entry = mounted.get(root);
        if (entry?.pending) {
            window.clearTimeout(entry.pending);
            entry.pending = 0;
        } else {
            entry = { dispose: start(root), pending: 0 };
            mounted.set(root, entry);
        }
        const e = entry;
        return () => {
            e.pending = window.setTimeout(() => {
                e.dispose();
                mounted.delete(root);
            }, 0);
        };
    }, []);

    return (
        <div ref={ref} className={`wl ${fraunces.variable}`}>
            <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
                <defs>
                    <filter id="watercolor" x="-30%" y="-30%" width="160%" height="160%">
                        <feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves={4} seed={3} result="noise" />
                        <feDisplacementMap in="SourceGraphic" in2="noise" scale={70} xChannelSelector="R" yChannelSelector="G" result="disp" />
                        <feGaussianBlur in="disp" stdDeviation={6} result="blur" />
                        <feTurbulence type="fractalNoise" baseFrequency=".08" numOctaves={2} seed={9} result="grain" />
                        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.25" result="grainA" />
                        <feComposite in="blur" in2="grainA" operator="in" result="textured" />
                        <feMorphology in="disp" operator="erode" radius={3} result="inner" />
                        <feComposite in="disp" in2="inner" operator="out" result="rim" />
                        <feGaussianBlur in="rim" stdDeviation={2} result="rimSoft" />
                        <feMerge>
                            <feMergeNode in="textured" />
                            <feMergeNode in="rimSoft" />
                        </feMerge>
                    </filter>
                    <filter id="watercolor2" x="-30%" y="-30%" width="160%" height="160%">
                        <feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves={3} seed={17} result="noise" />
                        <feDisplacementMap in="SourceGraphic" in2="noise" scale={90} xChannelSelector="G" yChannelSelector="B" result="disp" />
                        <feGaussianBlur in="disp" stdDeviation={10} />
                    </filter>
                    <filter id="watercolor-sm" x="-40%" y="-40%" width="180%" height="180%">
                        <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves={3} seed={5} result="noise" />
                        <feDisplacementMap in="SourceGraphic" in2="noise" scale={10} xChannelSelector="R" yChannelSelector="G" result="d" />
                        <feGaussianBlur in="d" stdDeviation={1.2} />
                    </filter>
                    <filter id="cardSh" x="-20%" y="-30%" width="140%" height="170%">
                        <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#2a2f55" floodOpacity=".12" />
                    </filter>
                    <filter id="melt" x="-10%" y="-10%" width="120%" height="120%">
                        <feTurbulence id="meltT" type="fractalNoise" baseFrequency=".011 .028" numOctaves={4} seed={3} result="n" />
                        <feDisplacementMap id="meltD" in="SourceGraphic" in2="n" scale={0} xChannelSelector="R" yChannelSelector="G" />
                    </filter>
                    <filter id="bleed" x="-10%" y="-60%" width="120%" height="220%">
                        <feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves={3} seed={2} result="noise" />
                        <feDisplacementMap in="SourceGraphic" in2="noise" scale={6} xChannelSelector="R" yChannelSelector="G" />
                    </filter>
                    <filter id="brush" x="-5%" y="-50%" width="110%" height="200%">
                        <feTurbulence type="fractalNoise" baseFrequency=".04 .4" numOctaves={3} seed={4} result="n" />
                        <feDisplacementMap in="SourceGraphic" in2="n" scale={8} />
                    </filter>
                </defs>
            </svg>

            {/* loader: the GreenLedger mark builds itself from its real parts (public/loader) while the page loads; once per visit */}
            <div id="loader" role="status" aria-live="polite" aria-label="Loading GreenLedger">
                <div className="ld-sheet" aria-hidden="true"></div>
                <div className="ld-glow" aria-hidden="true"></div>
                <div className="ld-stage" aria-hidden="true">
                    <svg className="ld-arc" viewBox="0 0 100 100">
                        <circle className="trk" cx="50" cy="50" r="49" />
                        <circle className="val" cx="50" cy="50" r="49" pathLength={1} />
                    </svg>
                    <div className="ld-mark">
                        <img className="gl-globe" src="/loader/globe.png" alt="" />
                        <img className="gl-seams" src="/loader/seams.png" alt="" />
                        <img className="gl-bar" src="/loader/bar1.png" alt="" style={cssVars({ "--k": 0, "--t": 42.8, "--b": 56.2 })} />
                        <img className="gl-bar" src="/loader/bar2.png" alt="" style={cssVars({ "--k": 1, "--t": 34.8, "--b": 50.8 })} />
                        <img className="gl-bar" src="/loader/bar3.png" alt="" style={cssVars({ "--k": 2, "--t": 28, "--b": 47.2 })} />
                        <img className="gl-bar" src="/loader/bar4.png" alt="" style={cssVars({ "--k": 3, "--t": 31.8, "--b": 38 })} />
                        <img className="gl-leaf" src="/loader/leaf.png" alt="" />
                    </div>
                </div>
                <div className="ld-word" aria-hidden="true">
                    {"GreenLedger".split("").map((c, i) => (
                        <span key={i} style={cssVars({ "--i": i })}>
                            {c}
                        </span>
                    ))}
                    <sup className="ld-tm">™</sup>
                </div>
                <p className="ld-std" aria-hidden="true">
                    GHG Protocol · EU CBAM · SEBI BRSR
                </p>
                <div className="ld-num" aria-hidden="true">
                    <b id="ldNum">0</b>
                    <small>%</small>
                </div>
            </div>
            <noscript>
                <style>{"#loader{display:none}"}</style>
            </noscript>
            {/* a repeat visit in the same session hides the loader before hydration, so it never flashes (a head style, not an
                attribute on the loader, so React's hydration sees the markup it rendered) */}
            <script dangerouslySetInnerHTML={{ __html: "try{var q=location.search;if(q.indexOf('nointro')>-1||(sessionStorage.getItem('gl_loader_seen')==='1'&&q.indexOf('loader')<0))document.head.insertAdjacentHTML('beforeend','<style>#loader{display:none}</style>')}catch(e){}" }} />

            <SiteNav home />

            <header className="hero">
                {/* city at dusk, printed on paper: the sky dissolves into the page, towers and water stay as ink */}
                <div className="bgv bgJ">
                    <video className="paperVid" src="/media/hero-city.mp4" muted loop playsInline preload="auto" aria-hidden="true"></video>
                </div>
                <div className="wrap grid">
                    <div className="reveal">
                        <div className="mono">◦ GHG Protocol · EU CBAM · SEBI BRSR · IPCC 2006</div>
                        <h1 style={{ marginTop: 22 }}>
                            The Industrial Carbon &amp;{" "}
                            <span className="stroke">
                                <em>Resource</em>
                                <svg viewBox="0 0 200 20" preserveAspectRatio="none">
                                    <path d="M4 12 C50 4,120 18,196 8" stroke="#d9a441" strokeWidth="14" fill="none" strokeLinecap="round" opacity=".55" filter="url(#brush)" />
                                </svg>
                            </span>{" "}
                            Engine
                        </h1>
                        <p className="sub">Bridging the gap between raw plant operations and enterprise-grade compliance.</p>
                        <p className="lead">
                            GreenLedger™ is not an abstract corporate reporting tool; it is an engine engineered specifically for the factory floor. Instead of asking your plant
                            teams to change how they work, the platform automatically organizes your existing fuel receipts, power bills, weighbridge slips, and laboratory test
                            reports into a verified, audit-ready data stream.
                        </p>
                        <div className="supported">
                            <div className="sup-head">
                                <span className="mono">Supported by</span>
                                <i></i>
                            </div>
                            <div className="sup-row">
                                <a href="https://www.startupindia.gov.in/" target="_blank" rel="noopener">
                                    <img src={IMG.startupIndia} alt="Startup India" />
                                    <span className="nm" aria-hidden="true">Startup India</span>
                                </a>
                                <a href="https://www.entrepreneurcafe.org/" target="_blank" rel="noopener">
                                    <img src={IMG.entrepreneurCafe} alt="Entrepreneur Cafe" />
                                    <span className="nm" aria-hidden="true">Entrepreneur Cafe</span>
                                </a>
                                <a href="https://www.rpsg.in" target="_blank" rel="noopener">
                                    <img src={IMG.rpsg2} alt="RP-Sanjiv Goenka Group" />
                                    <span className="nm" aria-hidden="true">RP-Sanjiv Goenka Group</span>
                                </a>
                                <a href="https://imik.edu.in" target="_blank" rel="noopener">
                                    <img src={IMG.imi} alt="IMI Kolkata" />
                                    <span className="nm" aria-hidden="true">IMI Kolkata</span>
                                </a>
                            </div>
                        </div>
                    </div>
                    <div className="ticker reveal" aria-label="Capabilities">
                        <div className="track" id="ticker"></div>
                    </div>
                </div>
            </header>

            <section className="fw-band" id="fwBand">
                <div className="wrap head center">
                    <span className="mono" style={{ display: "block" }}>Frameworks &amp; Standards We Cover</span>
                    <h2>Engineered for Leading Frameworks</h2>
                    <p>Stay informed with guidance inspired by leading climate, greenhouse gas, and sustainability disclosure frameworks.</p>
                </div>
                <div className="marquee">
                    <div className="track" id="marquee"></div>
                </div>
            </section>

            <section className="band" id="value">
                <div className="band-bg" aria-hidden="true">
                    <div className="lean">
                        <div className="rib r1"></div>
                        <div className="rib r2"></div>
                        <div className="rib r3"></div>
                    </div>
                </div>
                <div className="wrap pf">
                    <div className="reveal">
                        <div className="pf-head">
                            <h2>Our Value Propositions</h2>
                            <div className="mono">Your production grade esg software</div>
                        </div>
                        <div className="pf-list" id="vpTabs"></div>
                    </div>
                    <div className="pf-stage reveal" id="vp"></div>
                </div>
            </section>

            <section id="before-after">
                <div className="ba-bg" aria-hidden="true"></div>
                <div className="wrap">
                    <div className="ba-top reveal">
                        <div className="head" style={{ margin: 0 }}>
                            <div className="mono">Transformation engine / operational impact</div>
                            <h2>
                                Before GreenLedger™ <em>→</em> After GreenLedger™
                            </h2>
                            <p>
                                See how replacing manual spreadsheet workflows with GreenLedger™&apos;s financial-grade data engine turns regulatory ESG overhead into direct economic
                                returns for heavy industrial manufacturers.
                            </p>
                        </div>
                    </div>
                    <div className="cx" id="cx"></div>
                </div>
            </section>

            <section id="industries" className="inds">
                <div className="inds-bg" aria-hidden="true">
                    <div className="inds-band">
                        <img src={IMG.steel} alt="" data-k="steel" className="on" style={cssVars({ "--fy": "46%" })} loading="lazy" />
                        <img src={IMG.cement} alt="" data-k="cement" style={cssVars({ "--fy": "55%" })} loading="lazy" />
                        <img src={IMG.finance} alt="" data-k="finance" style={cssVars({ "--fy": "38%" })} loading="lazy" />
                        <img src={IMG.logistics} alt="" data-k="logistics" style={cssVars({ "--fy": "62%" })} loading="lazy" />
                        <i className="tint"></i>
                    </div>
                </div>
                <div className="wrap">
                    <div className="inds-head reveal">
                        <div>
                            <div className="mono">Industries We Serve</div>
                            <h2 style={{ marginTop: 14 }}>
                                Trusted by teams moving from compliance to <em>advantage</em>
                            </h2>
                        </div>
                        <div className="inds-side">
                            <p>
                                GreenLedger™ streamlines emissions tracking and carbon accounting for key industrial sectors, ensuring defensible audit trails from operations to
                                disclosures.
                            </p>
                        </div>
                    </div>
                    <div className="inds-bar reveal">
                        <button className="lr-play" id="indPlay" type="button" aria-controls="indRow" data-play="Play through industries">
                            <span className="lab">Pause</span>
                            <PlayIcons />
                        </button>
                    </div>
                    <div className="inds-row reveal" id="indRow" role="list"></div>
                </div>
            </section>

            <section id="solutions" aria-labelledby="solTitle">
                <div className="sx-bg" aria-hidden="true"></div>
                <div className="wrap">
                    <div className="sol-head reveal">
                        <h2 id="solTitle">
                            CBAM, BRSR and GHG accounting on <em>one platform</em>
                        </h2>
                        <p>Each is compiled from the activity data your teams already record, with the supporting documents attached.</p>
                    </div>
                    <div className="sb2 reveal">
                        {SOLUTIONS.map((x, i) => (
                            <article key={x.id} className={i ? "sb2-p" : "sb2-p on"} style={cssVars({ "--c": x.color })}>
                                <img src={x.img} alt={x.alt} loading="lazy" />
                                <button className="sb2-open" type="button" aria-expanded={!i} aria-controls={`sb2-${x.id}`}>
                                    <b>{x.name}</b>
                                    <small>{x.note}</small>
                                </button>
                                <div className="sb2-card" id={`sb2-${x.id}`} inert={i > 0}>
                                    <h3>{x.name}</h3>
                                    <small>{x.note}</small>
                                    <p>{x.lede}</p>
                                    <ul className="sol-pts">
                                        {x.points.map((t) => (
                                            <li key={t}>{t}</li>
                                        ))}
                                    </ul>
                                    <Link className="btn sol-go" href={x.href}>
                                        Open {x.name}
                                        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M3 8h10M9 4l4 4-4 4" />
                                        </svg>
                                    </Link>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section id="insights" aria-labelledby="giTitle">
                <div className="sx-bg" aria-hidden="true"></div>
                <div className="wrap">
                    <div className="gi-mast reveal">
                        <h2 id="giTitle">GreenLedger™ Insights</h2>
                        <div className="deck">
                            <b>Latest perspective from our research team</b>
                            <p>In-depth analysis, sector-specific reports, and expert guidance on ESG reporting, regulatory carbon accounting, and data governance.</p>
                        </div>
                    </div>
                    <article className="gi reveal">
                        <div className="gi-fig">
                            <Link className="gi-img" href={INSIGHT_HREF} tabIndex={-1} aria-hidden="true">
                                <img src={IMG.insight} alt="" />
                            </Link>
                            <div className="gi-q">
                                <small>
                                    <i className="dot" style={{ background: "var(--sage)" }} aria-hidden="true"></i>Before a single page is written, organizations must answer hundreds
                                    of operational questions:
                                </small>
                                <p className="gi-qt" id="giQ" aria-live="polite">
                                    How much electricity was consumed at each facility?
                                </p>
                                <button type="button" id="giNext">
                                    Next question
                                    <Arrow size={14} />
                                    <span id="giN">1 of 9</span>
                                </button>
                            </div>
                        </div>
                        <div className="gi-body">
                            <div className="gi-meta">ESG Reporting &amp; Carbon Accounting · June 2026 · 18 min read</div>
                            <h3>
                                <Link href={INSIGHT_HREF}>Why Reliable ESG Reporting Requires Systems, Not Prompts</Link>
                            </h3>
                            <p>
                                As ESG reporting transitions to a regulated business function, organizations are discovering that generating words with AI is easy. Generating
                                trusted numbers is the real challenge.
                            </p>
                            <div className="gi-foot">
                                <span>
                                    By <b>GreenLedger™ Research Team</b>
                                </span>
                                <Link className="btn" href={INSIGHT_HREF}>
                                    Read full article
                                    <Arrow size={16} />
                                </Link>
                            </div>
                        </div>
                    </article>
                </div>
            </section>

            <section id="team">
                <div className="sx-bg" aria-hidden="true"></div>
                <div className="wrap" style={{ position: "relative", zIndex: 2 }}>
                    <div className="head center reveal">
                        <div className="mono">GreenLedger™ Team</div>
                        <h2>
                            Led by Sustainability &amp; Technology <em>Visionaries</em>
                        </h2>
                        <p>
                            Meet the pioneers building the next generation of audit ready carbon accounting, regulatory compliance, and supply chain traceability systems.
                        </p>
                    </div>
                    <div className="team" id="teamGrid"></div>
                </div>
            </section>

            <section id="pricing">
                <div className="pr-field" aria-hidden="true">
                    <canvas></canvas>
                </div>
                <div className="wrap">
                    <div className="head center reveal">
                        <div className="mono">✦ Audit-Ready Platform Editions</div>
                        <h2>
                            Scale GreenLedger™ to Your <em>Operations</em>
                        </h2>
                        <p>
                            Explore our capability editions designed for every stage of your greenhouse gas accounting and sustainability journey. Find the perfect fit for your
                            organizational complexity.
                        </p>
                    </div>
                    <div className="plans reveal" id="plans"></div>
                </div>
            </section>

            <section id="deep-dive">
                <div className="wrap">
                    <div className="lr-top reveal">
                        <div className="head">
                            <h2>The longer read</h2>
                            <p>
                                How we think about the problem. Pick any topic for plain language context; this is the layer executives share with boards when they need more than a
                                feature list.
                            </p>
                        </div>
                        <button className="lr-play" id="lrPlay" type="button" aria-controls="lrPane" data-play="Play through topics">
                            <PlayIcons />
                            <span className="lab">Play through topics</span>
                        </button>
                    </div>
                    <div className="lr reveal">
                        <div className="lr-list" id="lrList" role="tablist" aria-label="Topics" aria-orientation="vertical"></div>
                        <article className="lr-pane" id="lrPane" role="tabpanel" tabIndex={0}></article>
                    </div>
                </div>
            </section>

            <SiteFooter home />
        </div>
    );
}

function PlayIcons() {
    return (
        <span className="icw">
            <svg className="ring" viewBox="0 0 50 50" aria-hidden="true">
                <circle className="trk" cx="25" cy="25" r="23" />
                <circle className="bar" cx="25" cy="25" r="23" pathLength={1} />
            </svg>
            <svg className="ic i-play" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 2.6v10.8a.8.8 0 0 0 1.2.7l8.6-5.4a.8.8 0 0 0 0-1.4L5.2 1.9a.8.8 0 0 0-1.2.7z" />
            </svg>
            <svg className="ic i-pause" viewBox="0 0 16 16" aria-hidden="true">
                <rect x="3.5" y="2.5" width="3" height="11" rx="1" />
                <rect x="9.5" y="2.5" width="3" height="11" rx="1" />
            </svg>
        </span>
    );
}

function Arrow({ size }: { size: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
    );
}
