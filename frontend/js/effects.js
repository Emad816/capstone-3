// the show: boxes that turn, poster colored glow, posters that fly to the cart, sparks and neon.
// nothing here talks to the API, and the store still works without it

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- every product glows in the main color of its own poster ----------

const glowColors = new Map();

function mainColor(image)
{
    if (glowColors.has(image.src)) return glowColors.get(image.src);

    let color = null;
    try
    {
        // a tiny copy of the poster is enough to find its strongest color
        const size = 16, canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(image, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        const hues = Array(12).fill(0); // one box per 30 degrees of the color wheel
        for (let i = 0; i < data.length; i += 4)
        {
            const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
            const max = Math.max(r, g, b), strength = max - Math.min(r, g, b);
            if (strength < .15) continue; // gray says nothing
            const hue = max === r ? ((g - b) / strength + 6) % 6 : max === g ? (b - r) / strength + 2 : (r - g) / strength + 4;
            hues[Math.floor(hue * 2) % 12] += strength;
        }
        const best = Math.max(...hues);
        if (best > 3) color = `hsl(${hues.indexOf(best) * 30 + 15} 95% 62%)`;
    }
    catch { /* a page opened straight from the disk may not read pixels, so it keeps the cyan glow */ }

    glowColors.set(image.src, color);
    return color;
}

document.addEventListener("load", event =>
{
    const image = event.target;
    if (!image.matches?.("img.art")) return;
    const color = mainColor(image);
    if (color) image.closest("[data-glow]")?.style.setProperty("--glow", color);
}, true);

// ---------- cards lean toward the mouse ----------

let leaning = null;

function standStraight()
{
    if (!leaning) return;
    for (const name of ["--lean-x", "--lean-y"]) leaning.style.removeProperty(name);
    leaning = null;
}

if (!calm) document.addEventListener("pointermove", event =>
{
    const card = event.pointerType === "mouse" ? event.target.closest?.("[data-lean]") : null;
    if (card !== leaning) standStraight();
    if (!card) return;

    leaning = card;
    const box = card.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
    card.style.setProperty("--lean-x", `${((.5 - y) * 12).toFixed(1)}deg`);
    card.style.setProperty("--lean-y", `${((x - .5) * 20).toFixed(1)}deg`);
    card.style.setProperty("--light-x", `${(x * 100).toFixed(0)}%`);
    card.style.setProperty("--light-y", `${(y * 100).toFixed(0)}%`);
});

document.documentElement.addEventListener("pointerleave", standStraight);

// ---------- depth ----------

// the signs and the headline move a little against the city
const hero = document.querySelector(".hero");
let mouse = null;

if (!calm) addEventListener("pointermove", event =>
{
    if (event.pointerType !== "mouse" || scrollY > innerHeight) return;
    if (!mouse) requestAnimationFrame(() =>
    {
        hero.style.setProperty("--mouse-x", (mouse.clientX / innerWidth * 2 - 1).toFixed(3));
        hero.style.setProperty("--mouse-y", (mouse.clientY / innerHeight * 2 - 1).toFixed(3));
        mouse = null;
    });
    mouse = event;
}, { passive: true });

// ---------- neon ----------

// a new word on a neon sign flickers before it stays on
function lightUp(sign, words)
{
    if (sign.textContent === words) return;
    sign.textContent = sign.dataset.text = words;
    if (!calm) sign.animate({ opacity: [.1, 1, .15, .9, .3, 1] }, { duration: 520, easing: "steps(6)" });
}

// the signs further down switch on when you get to them
if (!calm)
{
    const arrive = new IntersectionObserver(entries => entries.filter(entry => entry.isIntersecting).forEach(({ target }) =>
    {
        arrive.unobserve(target);
        target.animate({ opacity: [.08, .9, .12, 1, .2, .2, 1] }, { duration: 900, easing: "steps(7)" });
    }), { threshold: .6 });
    document.querySelectorAll("h2.neon, .footer-sign").forEach(sign => arrive.observe(sign));
}

// ---------- sparks ----------

const sparkColors = ["#ffb163", "#ffe81f", "#ff2e7e", "#29e6f0", "#fff"];
let sparks = [], sparkSheet = null;

function burst(x, y, amount, power = 1, turn = null)
{
    if (calm || !HTMLElement.prototype.showPopover) return;
    for (let i = 0; i < amount; i++)
    {
        const angle = turn === null ? Math.random() * Math.PI * 2 : turn + (Math.random() - .5) * 1.1, speed = (2 + Math.random() * 9) * power;
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, fade: .012 + Math.random() * .022, wide: 1 + Math.random() * 2, color: sparkColors[Math.floor(Math.random() * sparkColors.length)] });
    }
    if (sparkSheet) { sparkSheet.hidePopover(); sparkSheet.showPopover(); return; } // back on top of a dialog that just opened

    sparkSheet = document.createElement("canvas");
    sparkSheet.className = "sparks";
    sparkSheet.popover = "manual";
    sparkSheet.width = innerWidth; sparkSheet.height = innerHeight;
    document.body.append(sparkSheet);
    sparkSheet.showPopover();
    requestAnimationFrame(drawSparks);
}

function drawSparks()
{
    const ctx = sparkSheet.getContext("2d");
    ctx.clearRect(0, 0, sparkSheet.width, sparkSheet.height);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    sparks = sparks.filter(spark => (spark.life -= spark.fade) > 0);
    for (const spark of sparks)
    {
        spark.vx *= .97; spark.vy = spark.vy * .97 + .16; // air and gravity
        spark.x += spark.vx; spark.y += spark.vy;
        ctx.globalAlpha = Math.min(1, spark.life * 1.6);
        ctx.strokeStyle = spark.color;
        ctx.lineWidth = spark.wide;
        ctx.beginPath(); ctx.moveTo(spark.x, spark.y); ctx.lineTo(spark.x - spark.vx * 2.2, spark.y - spark.vy * 2.2); ctx.stroke();
    }
    if (sparks.length) requestAnimationFrame(drawSparks);
    else { sparkSheet.remove(); sparkSheet = null; }
}

// an order went through
function celebrate()
{
    const w = innerWidth, h = innerHeight;
    burst(w / 2, h * .2, 60, 1.1);
    [[0, 260], [w, 420], [0, 760], [w, 900]].forEach(([x, wait]) => setTimeout(() => burst(x, h * .8, 70, 1.9, x ? -2.2 : -.95), wait));
}

// ---------- movement ----------

// new results land on the shelf one after the other
function dealCards(cards)
{
    if (calm) return;
    if (!cards.length) return;
    [...cards].slice(0, 18).forEach((card, i) => card.animate(
        [{ opacity: 0, translate: "0 -26px" }, { opacity: 1, translate: "0 0" }],
        { duration: 420, delay: i * 30, easing: "cubic-bezier(.3, 1.3, .5, 1)", fill: "backwards" }));

    // a line of warm light runs down the shelves first
    const scan = document.createElement("div");
    scan.className = "scan";
    cards[0].parentElement.append(scan);
    scan.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${innerHeight}px)`, opacity: 0 }], { duration: 760, easing: "ease-in" }).finished.finally(() => scan.remove());
}

// the poster that was clicked grows into the poster in the dialog
function morph(from, change, findTarget)
{
    if (calm || !from || !document.startViewTransition) { change(); return; }

    from.style.viewTransitionName = "poster";
    const transition = document.startViewTransition(() =>
    {
        from.style.viewTransitionName = "";
        change();
        findTarget().style.viewTransitionName = "poster";
    });
    transition.finished.finally(() => { const target = findTarget(); if (target) target.style.viewTransitionName = ""; });
}

// a copy of the poster flies into the cart button
function flyToCart(art, cartButton)
{
    if (calm || !art || !HTMLElement.prototype.showPopover) return;
    const from = art.getBoundingClientRect(), to = cartButton.getBoundingClientRect();
    if (!from.width) return;

    const flyer = document.createElement("div");
    flyer.className = "flyer";
    flyer.popover = "manual"; // popovers are drawn above open dialogs
    flyer.append(art.cloneNode(true));
    flyer.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
    document.body.append(flyer);
    flyer.showPopover();

    const x = to.left + to.width / 2 - from.left - from.width / 2, y = to.top + to.height / 2 - from.top - from.height / 2;
    flyer.animate([
        { transform: "none", opacity: 1 },
        { transform: `translate(${x * .45}px, ${y * .45 - 90}px) scale(.55) rotate(10deg)`, opacity: 1, offset: .5 },
        { transform: `translate(${x}px, ${y}px) scale(.06) rotate(24deg)`, opacity: .5 }
    ], { duration: 680, easing: "cubic-bezier(.5, 0, .3, 1)" }).finished.finally(() =>
    {
        flyer.remove();
        burst(to.left + to.width / 2, to.top + to.height / 2, 34, .8);
    });
    setTimeout(() => flyer.remove(), 1500); // in case the browser paused the animation
}

// the arrows move the featured row by most of a screen
document.addEventListener("click", event =>
{
    const arrow = event.target.closest("[data-slide]");
    if (!arrow) return;
    const row = document.getElementById("featured-list");
    row.scrollBy({ left: Number(arrow.dataset.slide) * row.clientWidth * .7, behavior: calm ? "auto" : "smooth" });
});
