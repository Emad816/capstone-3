// the show: tilting cards, poster colored glow, posters that fly to the cart.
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
    card.style.setProperty("--lean-x", `${((.5 - y) * 14).toFixed(1)}deg`);
    card.style.setProperty("--lean-y", `${((x - .5) * 18).toFixed(1)}deg`);
    card.style.setProperty("--light-x", `${(x * 100).toFixed(0)}%`);
    card.style.setProperty("--light-y", `${(y * 100).toFixed(0)}%`);
});

document.documentElement.addEventListener("pointerleave", standStraight);

// ---------- movement ----------

// new results land on the shelf one after the other
function dealCards(cards)
{
    if (calm) return;
    [...cards].slice(0, 18).forEach((card, i) => card.animate(
        [{ opacity: 0, translate: "0 34px", filter: "brightness(3)" }, { opacity: 1, translate: "0 0", filter: "none" }],
        { duration: 380, delay: i * 28, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "backwards" }));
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
    ], { duration: 680, easing: "cubic-bezier(.5, 0, .3, 1)" }).finished.finally(() => flyer.remove());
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
