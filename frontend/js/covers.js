// draws a neon cover for each product, so the store looks right without pictures.
// the same product always gets the same cover, because the randomness starts from its id

const INKS = {
    Adventure:  ["#1c1450", "#ff7a3d", "#ffe81f", "#29e6f0"],
    Action:     ["#3d0a3a", "#ff2e7e", "#ffe81f", "#ffffff"],
    RPG:        ["#1b0f4a", "#a55bff", "#29e6f0", "#ffe81f"],
    Shooter:    ["#062a3c", "#29e6f0", "#ff2e7e", "#ffffff"],
    Racing:     ["#2a0b4e", "#ff2e7e", "#ffe81f", "#29e6f0"],
    Simulation: ["#083436", "#35e08c", "#ffe81f", "#29e6f0"],
    Strategy:   ["#3a1408", "#ff7a3d", "#ffe81f", "#ff2e7e"],
    Sports:     ["#06351f", "#35e08c", "#ffffff", "#ffe81f"],
    Fighting:   ["#430b1c", "#ff2e4d", "#ffe81f", "#29e6f0"],
    Puzzle:     ["#221058", "#ff2e7e", "#29e6f0", "#ffe81f"],
    Gear:       ["#ffe81f", "#120c2c", "#ff2e7e", "#120c2c"],
    GearCyan:   ["#29e6f0", "#120c2c", "#ff2e7e", "#120c2c"],
    GearPink:   ["#ff2e7e", "#120c2c", "#ffe81f", "#120c2c"]
};

function seeded(seed)
{
    let s = (seed * 2654435761) >>> 0;
    return () =>
    {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const spread = (r, low, high) => low + r() * (high - low);

// one drawing per genre. the canvas is 300 x 400, and the title sits in the bottom third
const genreArt = {
    Adventure(r, [, a, b, c])
    {
        const ridge = (y, h, color, o) =>
        {
            let points = `0,400 0,${y}`;
            for (let x = 0; x <= 300; x += 50) points += ` ${x},${(y - r() * h).toFixed(0)}`;
            return `<polygon points="${points} 300,400" fill="${color}" opacity="${o}"/>`;
        };
        const x = spread(r, 90, 210), y = spread(r, 95, 140);
        return `<circle cx="${x}" cy="${y}" r="62" fill="${b}"/><circle cx="${x}" cy="${y}" r="84" fill="none" stroke="${b}" stroke-width="2" opacity=".5"/>`
            + ridge(210, 70, a, .9) + ridge(250, 60, c, .55) + ridge(300, 60, "#0d0a1f", 1);
    },
    Action(r, [, a, b, d])
    {
        return range(9, i =>
        {
            const x = i * 42 - 60 + r() * 20, w = spread(r, 6, 34);
            return `<polygon points="${x + 120},0 ${x + 120 + w},0 ${x + w - 20},400 ${x - 20},400" fill="${[a, a, b, d][Math.floor(r() * 4)]}" opacity="${spread(r, .35, 1).toFixed(2)}"/>`;
        });
    },
    RPG(r, [, a, b, c])
    {
        const turn = r() * 60, kind = Math.floor(r() * 3);
        if (kind === 1) // a watching eye
            return range(16, i => `<path d="M150 150L${(150 + 260 * Math.cos(i * .393)).toFixed(0)} ${(150 + 260 * Math.sin(i * .393)).toFixed(0)}" stroke="${a}" stroke-width="${(2 + r() * 12).toFixed(0)}" opacity=".5"/>`)
                + `<path d="M22 150Q150 30 278 150Q150 270 22 150z" fill="${c}"/><circle cx="150" cy="150" r="54" fill="${INKS.RPG[0]}"/><ellipse cx="150" cy="150" rx="13" ry="48" fill="${b}"/>`;
        if (kind === 2) // a shield
            return range(5, i => `<circle cx="150" cy="150" r="${200 - i * 34}" fill="${i % 2 ? INKS.RPG[0] : a}" opacity=".55"/>`)
                + `<path d="M150 40L240 72V150Q240 224 150 262Q60 224 60 150V72z" fill="${b}"/><path d="M150 40V262Q60 224 60 150V72z" fill="#fff" opacity=".35"/><polygon points="150,88 168,132 214,136 178,166 190,212 150,186 110,212 122,166 86,136 132,132" fill="${c}"/>`;
        return `<g fill="none" stroke="${a}" stroke-width="3"><circle cx="150" cy="150" r="112"/><circle cx="150" cy="150" r="96" stroke-width="1"/>`
            + range(2, i => `<polygon points="150,54 233,198 67,198" transform="rotate(${turn + i * 60} 150 150)" stroke="${b}" stroke-width="2"/>`)
            + `</g>` + range(12, i => `<rect x="147" y="42" width="6" height="${8 + r() * 14}" fill="${b}" transform="rotate(${i * 30} 150 150)"/>`)
            + `<polygon points="150,30 162,60 158,214 142,214 138,60" fill="${c}"/><rect x="112" y="212" width="76" height="10" fill="${c}"/><rect x="144" y="222" width="12" height="40" fill="${a}"/>`;
    },
    Shooter(r, [, a, b, d])
    {
        const x = spread(r, 110, 190), y = spread(r, 110, 170);
        return range(9, i => `<path d="M0 ${i * 34}H300" stroke="${a}" opacity=".18"/><path d="M${i * 38} 0V400" stroke="${a}" opacity=".18"/>`)
            + `<g fill="none" stroke="${a}"><circle cx="${x}" cy="${y}" r="92" stroke-width="3" stroke-dasharray="${90 + r() * 40} 24"/><circle cx="${x}" cy="${y}" r="58" stroke-width="10" opacity=".45"/><circle cx="${x}" cy="${y}" r="24" stroke="${b}" stroke-width="4"/></g>`
            + `<path d="M${x} 0V${y - 34}M${x} ${y + 34}V400M0 ${y}H${x - 34}M${x + 34} ${y}H300" stroke="${d}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="6" fill="${b}"/>`;
    },
    Racing(r, [, a, b, c])
    {
        const x = spread(r, 120, 180);
        return `<circle cx="${x}" cy="130" r="80" fill="${b}"/>` + range(5, i => `<rect x="0" y="${128 + i * 17}" width="300" height="${3 + i * 2}" fill="#2a0b4e"/>`)
            + `<rect y="205" width="300" height="195" fill="#120c2c"/><polygon points="${x - 8},205 ${x + 8},205 330,400 -30,400" fill="${a}"/>`
            + range(5, i => `<polygon points="${x - 1 - i},${212 + i * i * 9} ${x + 1 + i},${212 + i * i * 9} ${x + 4 + i * 3},${222 + i * i * 12} ${x - 4 - i * 3},${222 + i * i * 12}" fill="#fff"/>`)
            + `<path d="M0 205H300" stroke="${c}" stroke-width="4"/>`;
    },
    Simulation(r, [, a, b, c])
    {
        const block = (x, y, h, color) => `<polygon points="${x},${y - h} ${x + 34},${y - h + 17} ${x},${y - h + 34} ${x - 34},${y - h + 17}" fill="${color}"/>`
            + `<polygon points="${x - 34},${y - h + 17} ${x},${y - h + 34} ${x},${y + 34} ${x - 34},${y + 17}" fill="${color}" opacity=".55"/><polygon points="${x + 34},${y - h + 17} ${x},${y - h + 34} ${x},${y + 34} ${x + 34},${y + 17}" fill="${color}" opacity=".3"/>`;
        return range(4, row => range(4, col => block(150 + (col - row) * 36, 110 + (col + row) * 18, spread(r, 8, 90), [a, a, b, c][Math.floor(r() * 4)])));
    },
    Strategy(r, [, a, b, c])
    {
        return range(7, row => range(6, col =>
        {
            const x = col * 58 + (row % 2) * 29, y = row * 50 + 10;
            const hex = range(6, i => `${(x + 31 * Math.sin(i * Math.PI / 3)).toFixed(1)},${(y + 31 * Math.cos(i * Math.PI / 3)).toFixed(1)} `);
            const pick = r();
            return pick < .45 ? `<polygon points="${hex}" fill="${[a, b, c][Math.floor(r() * 3)]}" opacity="${(.4 + r() * .6).toFixed(2)}"/>`
                              : `<polygon points="${hex}" fill="none" stroke="${a}" opacity=".5"/>`;
        }));
    },
    Sports(r, [, a, b, c])
    {
        return range(6, i => `<rect x="${i * 50}" width="25" height="400" fill="${a}" opacity=".22"/>`)
            + `<g fill="none" stroke="${b}" stroke-width="4"><circle cx="150" cy="150" r="70"/><path d="M0 150H300"/><rect x="85" y="-30" width="130" height="70"/></g><circle cx="${spread(r, 90, 210)}" cy="${spread(r, 90, 200)}" r="20" fill="${c}"/>`;
    },
    Fighting(r, [, a, b, c])
    {
        return `<polygon points="0,0 170,0 120,400 0,400" fill="${a}"/><polygon points="180,0 300,0 300,400 130,400" fill="${c}"/>`
            + `<g transform="translate(150 150)">` + range(14, i => `<polygon points="-9,0 9,0 0,-${(80 + r() * 60).toFixed(0)}" fill="${i % 2 ? b : "#fff"}" transform="rotate(${i * 25.7})"/>`) + `</g>`;
    },
    Puzzle(r, [, a, b, c])
    {
        return range(6, row => range(5, col => r() < .75
            ? `<rect x="${10 + col * 57}" y="${10 + row * 57}" width="51" height="51" rx="${r() < .4 ? 26 : 3}" fill="${[a, b, c][Math.floor(r() * 3)]}"/>` : ""));
    }
};

// gear is drawn as an object, picked from words in the product's name
const gearArt = [
    [/controller/i, k => `<path d="M80 100h140c42 0 60 122 32 134-22 9-42-44-62-44h-80c-20 0-40 53-62 44-28-12-10-134 32-134z" fill="${k}"/><g fill="var(--paper)"><circle cx="112" cy="172" r="15"/><circle cx="188" cy="172" r="15"/><path d="M86 124h12v12h12v12H98v12H86v-12H74v-12h12z"/><circle cx="214" cy="126" r="6"/><circle cx="230" cy="142" r="6"/><circle cx="198" cy="142" r="6"/><circle cx="214" cy="158" r="6"/></g>`],
    [/headset(?! stand)/i, k => `<path d="M70 180v-20a80 80 0 0 1 160 0v20" fill="none" stroke="${k}" stroke-width="18"/><rect x="52" y="166" width="42" height="76" rx="12" fill="${k}"/><rect x="206" y="166" width="42" height="76" rx="12" fill="${k}"/><path d="M74 242c0 30 30 34 56 34" fill="none" stroke="${k}" stroke-width="7"/><circle cx="136" cy="276" r="10" fill="${k}"/>`],
    [/microphone/i, k => `<rect x="112" y="60" width="76" height="130" rx="38" fill="${k}"/>${range(5, i => `<path d="M112 ${92 + i * 16}h76" stroke="var(--paper)" stroke-width="4"/>`)}<path d="M92 150v14a58 58 0 0 0 116 0v-14M150 222v36M104 262h92" fill="none" stroke="${k}" stroke-width="12"/>`],
    [/webcam/i, k => `<rect x="60" y="100" width="180" height="84" rx="42" fill="${k}"/><circle cx="150" cy="142" r="32" fill="var(--paper)"/><circle cx="150" cy="142" r="19" fill="${k}"/><path d="M130 184h40l16 60h-72z" fill="${k}"/>`],
    [/mousepad/i, k => `<polygon points="40,220 90,100 280,130 240,262" fill="${k}"/><polygon points="62,214 104,116 262,141 230,244" fill="none" stroke="var(--paper)" stroke-width="3"/><ellipse cx="172" cy="180" rx="18" ry="28" fill="var(--paper)" transform="rotate(20 172 180)"/>`],
    [/mouse/i, k => `<rect x="98" y="66" width="104" height="180" rx="52" fill="${k}"/><path d="M150 66v74M98 140h104" stroke="var(--paper)" stroke-width="5"/><rect x="143" y="92" width="14" height="32" rx="7" fill="var(--paper)"/>`],
    [/keyboard/i, k => `<rect x="28" y="110" width="244" height="112" rx="8" fill="${k}"/>${range(4, y => range(10, x => (y === 3 && x > 2 && x < 7) ? "" : `<rect x="${39 + x * 22.5}" y="${121 + y * 24}" width="18" height="18" rx="3" fill="var(--paper)"/>`))}<rect x="106" y="193" width="86" height="18" rx="3" fill="var(--paper)"/>`],
    [/stream deck/i, k => `<rect x="50" y="86" width="200" height="140" rx="16" fill="${k}"/>${range(3, y => range(5, x => `<rect x="${64 + x * 35}" y="${102 + y * 37}" width="29" height="29" rx="6" fill="var(--paper)"/>`))}`],
    [/monitor/i, k => `<rect x="34" y="76" width="232" height="142" rx="6" fill="${k}"/><rect x="46" y="88" width="208" height="112" fill="var(--paper)"/><path d="M46 200l62-64 40 34 44-54 62 60v24z" fill="${k}"/><path d="M150 218v36M98 258h104" stroke="${k}" stroke-width="14"/>`],
    [/chair/i, k => `<path d="M104 50h92l10 128H94z" fill="${k}"/><path d="M126 50v128M174 50v128" stroke="var(--paper)" stroke-width="5"/><rect x="82" y="182" width="136" height="28" rx="12" fill="${k}"/><path d="M150 210v34M96 268l54-26 54 26M70 150v44M230 150v44" fill="none" stroke="${k}" stroke-width="11"/><circle cx="94" cy="272" r="9" fill="${k}"/><circle cx="206" cy="272" r="9" fill="${k}"/>`],
    [/desk/i, k => `<rect x="26" y="146" width="248" height="16" fill="${k}"/><path d="M52 162l-10 104M248 162l10 104" stroke="${k}" stroke-width="13"/><rect x="92" y="72" width="116" height="62" fill="${k}"/><rect x="100" y="80" width="100" height="46" fill="var(--paper)"/><path d="M150 134v12" stroke="${k}" stroke-width="12"/>`],
    [/led|light/i, k => `<path d="M30 96c60-50 90 50 150 10s70 0 90 10M30 156c60-50 90 50 150 10s70 0 90 10M30 216c60-50 90 50 150 10s70 0 90 10" fill="none" stroke="${k}" stroke-width="22"/><path d="M30 96c60-50 90 50 150 10s70 0 90 10M30 156c60-50 90 50 150 10s70 0 90 10M30 216c60-50 90 50 150 10s70 0 90 10" fill="none" stroke="var(--paper)" stroke-width="8" stroke-dasharray="8 14"/>`],
    [/cable/i, k => `<path d="M60 80c140 0-10 80 90 80s-40 90 90 90" fill="none" stroke="${k}" stroke-width="13"/><rect x="28" y="64" width="42" height="32" fill="${k}"/><rect x="232" y="234" width="42" height="32" fill="${k}"/>`],
    [/case/i, k => `<rect x="48" y="104" width="204" height="138" rx="26" fill="${k}"/><path d="M116 104V82h68v22" fill="none" stroke="${k}" stroke-width="12"/><path d="M48 172h204" stroke="var(--paper)" stroke-width="5" stroke-dasharray="7 5"/>`],
    [/./, k => `<rect x="104" y="52" width="92" height="156" rx="8" fill="${k}"/><path d="M122 78h56M122 94h56M122 110h56" stroke="var(--paper)" stroke-width="5"/><polygon points="66,262 88,216 212,216 234,262" fill="${k}"/><circle cx="150" cy="180" r="9" fill="var(--paper)"/>`]
];

function coverFor(product)
{
    const r = seeded(product.productId);
    const draw = genreArt[product.subCategory];

    if (draw)
    {
        // same genre, different mix of colors, so two shooters don't look like twins
        const [back, ...bright] = INKS[product.subCategory];
        const inks = [back, ...bright.map((_, i) => bright[(i + product.productId % bright.length) % bright.length])];
        return `<svg class="art" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="background:${inks[0]}">${draw(r, inks)}</svg>`;
    }

    const inks = INKS[["Gear", "GearCyan", "GearPink"][product.productId % 3]];
    const drawing = gearArt.find(([words]) => words.test(product.name))[1];
    return `<svg class="art" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="background:${inks[0]};--paper:${inks[0]}">`
        + `<g transform="translate(0 14)">${drawing(inks[1])}</g></svg>`;
}
