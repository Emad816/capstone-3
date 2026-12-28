// the animated city behind the headline: buildings once, then rain, traffic, hover cars and blinking lights

function startCity(canvas)
{
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = canvas.getContext("2d", { alpha: false });
    const mirror = document.createElement("canvas"), mirrorCtx = mirror.getContext("2d", { alpha: false }); // small copy for the wet street
    let width, height, street, layers, drops, cars, flyers, windows, frame = 0, began = 0, last = 0, step = 1, visible = true;

    const layerStyle = [
        { color: "#3b1552", low: .30, high: .62, wide: [40, 90], lights: 0 },
        { color: "#22103f", low: .22, high: .52, wide: [60, 130], lights: .22 },
        { color: "#100a26", low: .10, high: .34, wide: [90, 190], lights: .34 }
    ];

    function build()
    {
        const box = canvas.getBoundingClientRect();
        const scale = Math.min(devicePixelRatio || 1, 1.5, 1600 / box.width);
        width = box.width; height = box.height; street = height * .86;
        canvas.width = width * scale; canvas.height = height * scale;
        mirror.width = Math.ceil(width / 2); mirror.height = Math.ceil(height / 2);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);

        const r = seeded(2077);
        windows = [];
        layers = layerStyle.map((style, depth) =>
        {
            const sheet = document.createElement("canvas");
            sheet.width = canvas.width; sheet.height = canvas.height;
            const c = sheet.getContext("2d");
            c.setTransform(scale, 0, 0, scale, 0, 0);

            for (let x = -30; x < width + 30;)
            {
                const w = spread(r, ...style.wide), h = street * spread(r, style.low, style.high), y = street - h;
                c.fillStyle = style.color;
                c.fillRect(x, y, w + 1, h);

                const roof = r();
                if (roof < .3) c.fillRect(x + w * .2, y - 14, w * .5, 14);
                else if (roof < .6)
                {
                    c.fillRect(x + w * .5, y - 46, 2, 46);
                    windows.push({ x: x + w * .5 - 1, y: y - 48, w: 4, h: 4, color: "#ff2e4d", at: r() });
                }

                for (let wy = y + 12; style.lights && wy < street - 14; wy += 13)
                {
                    for (let wx = x + 8; wx < x + w - 10; wx += 11)
                    {
                        if (r() > style.lights) continue;
                        const color = r() < .62 ? "#ffcf6b" : r() < .5 ? "#29e6f0" : "#ff5f9e";
                        c.globalAlpha = spread(r, .25, depth === 2 ? .95 : .55);
                        c.fillStyle = color;
                        c.fillRect(wx, wy, 5, 7);
                        c.globalAlpha = 1;
                    }
                }
                x += w + (r() < .25 ? spread(r, 6, 34) : 0);
            }

            // the signs and the billboard hang on real towers
            if (depth === 1) for (const id of ["signs", "billboard"])
            {
                const sign = document.getElementById(id);
                if (!sign.offsetWidth) continue;
                const x = sign.offsetLeft - 26, y = sign.offsetTop - 30, w = sign.offsetWidth + 52;
                c.fillStyle = "#1a0c36";
                c.fillRect(x, y, w, street - y);
                c.fillRect(x + w * .25, y - 22, w * .5, 22);
                c.fillRect(x + w * .5 - 1, y - 70, 3, 50);
                windows.push({ x: x + w * .5 - 2, y: y - 73, w: 5, h: 5, color: "#ff2e4d", at: r() });
                for (let wy = y + 14; wy < street; wy += 16)
                    for (let wx = x + 10; wx < x + w - 10; wx += 14)
                        if (r() < .2) { c.globalAlpha = spread(r, .2, .6); c.fillStyle = r() < .6 ? "#ffcf6b" : "#29e6f0"; c.fillRect(wx, wy, 7, 8); c.globalAlpha = 1; }
            }

            // smog between the layers makes the far buildings feel far
            const smog = c.createLinearGradient(0, street * .45, 0, street);
            smog.addColorStop(0, "rgba(255,46,126,0)");
            smog.addColorStop(1, `rgba(255,70,120,${[.5, .3, .1][depth]})`);
            c.globalCompositeOperation = "source-atop";
            c.fillStyle = smog;
            c.fillRect(0, 0, width, height);
            return sheet;
        });

        drops = Array.from({ length: Math.round(width / 7) }, () => ({ x: Math.random() * width * 1.2, y: Math.random() * height, l: 8 + Math.random() * 18, v: 9 + Math.random() * 9 }));
        cars = Array.from({ length: Math.max(5, Math.round(width / 150)) }, (_, i) => ({ x: Math.random() * width, y: street * (.28 + (i % 4) * .11), v: (.5 + Math.random() * 1.3) * (i % 2 ? 1 : -1) }));

        // a few hover cars come close enough to see
        flyers = [[.2, .34, 1.5, 1.5, "#29e6f0"], [.75, .52, -1.1, 1.1, "#ff2e7e"], [.5, .66, 2.2, 1.9, "#ffe81f"]]
            .map(([x, y, v, size, color]) => ({ x: x * width, y: y * street, v, size: size * Math.min(1, width / 900), color }));
    }

    function hoverCar(car, now)
    {
        if (!still) car.x += car.v * step;
        if (car.x > width + 260) car.x = -120;
        if (car.x < -260) car.x = width + 120;

        ctx.save();
        ctx.translate(car.x, car.y + (still ? 0 : Math.sin(now / 600 + car.size * 9) * 5));
        ctx.scale(Math.sign(car.v) * car.size, car.size);

        const beam = ctx.createLinearGradient(26, 0, 130, 0);
        beam.addColorStop(0, "rgba(255,244,200,.4)"); beam.addColorStop(1, "rgba(255,244,200,0)");
        ctx.fillStyle = beam;
        ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(130, -8); ctx.lineTo(130, 22); ctx.fill();

        ctx.fillStyle = "#0a0718";
        ctx.fill(new Path2D("M-27 3L-24-5L-9-7L0-14L12-13L21-6L29-1L26 6L-23 6z"));
        ctx.fillStyle = "#7df3f8";
        ctx.fill(new Path2D("M-5-7L2-12L11-11L16-6z"));
        ctx.fillStyle = "#ff2e4d"; ctx.fillRect(-28, -2, 5, 3);
        ctx.fillStyle = "#fff"; ctx.fillRect(25, -1, 4, 3);
        ctx.fillStyle = car.color;
        ctx.globalAlpha = .12; ctx.fillRect(-25, 3, 52, 10);
        ctx.globalAlpha = .25; ctx.fillRect(-22, 5, 46, 6);
        ctx.globalAlpha = 1; ctx.fillRect(-19, 7, 40, 2);
        ctx.restore();
    }

    function paint(now)
    {
        const age = still ? 9 : (now - began) / 1000;

        const sky = ctx.createLinearGradient(0, 0, 0, street);
        sky.addColorStop(0, "#0d0a1f"); sky.addColorStop(.45, "#2b1150"); sky.addColorStop(.8, "#8b1d5c"); sky.addColorStop(1, "#ff6a4d");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, height);

        // two searchlights sweep behind the buildings
        [[.24, 0, "41,230,240"], [.66, 2.4, "255,232,31"]].forEach(([at, delay, color]) =>
        {
            const angle = still ? .2 : Math.sin(now / 3800 + delay) * .55, long = height * 1.1;
            ctx.save();
            ctx.translate(width * at, street); ctx.rotate(angle);
            const beam = ctx.createLinearGradient(0, 0, 0, -long);
            beam.addColorStop(0, `rgba(${color},.3)`); beam.addColorStop(1, `rgba(${color},0)`);
            ctx.fillStyle = beam;
            ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-long * .09, -long); ctx.lineTo(long * .09, -long); ctx.lineTo(6, 0); ctx.fill();
            ctx.restore();
        });

        // the power comes on from the back of the city to the front
        layers.forEach((sheet, i) =>
        {
            const on = Math.min(1, Math.max(0, (age - i * .35) / .5));
            ctx.globalAlpha = on < 1 && Math.floor(age * 22) % 3 === 0 ? on * .4 : on;
            const drift = still ? 0 : scrollY * [.18, .1, 0][i];
            ctx.drawImage(sheet, 0, drift, width, height);
            ctx.globalAlpha = 1;

            if (i === 1) cars.forEach(car =>
            {
                if (!still) car.x += car.v * step;
                if (car.x < -60) car.x = width + 60;
                if (car.x > width + 60) car.x = -60;
                const way = Math.sign(car.v), tail = ctx.createLinearGradient(car.x, 0, car.x - way * 54, 0);
                tail.addColorStop(0, way > 0 ? "#ff2e7e" : "#29e6f0"); tail.addColorStop(1, "rgba(0,0,0,0)");
                ctx.fillStyle = tail;
                ctx.fillRect(Math.min(car.x, car.x - way * 54), car.y, 54, 2);
                ctx.fillStyle = "#fff";
                ctx.fillRect(car.x, car.y - 1, 4, 3);
            });
            if (i === 1 && age > .9) flyers.forEach(car => hoverCar(car, now));
        });

        windows.forEach(light =>
        {
            if (Math.sin(now / 500 + light.at * 6) < 0 && !still) return;
            ctx.fillStyle = light.color;
            ctx.fillRect(light.x, light.y, light.w, light.h);
        });

        // wet street: the city upside down
        mirrorCtx.drawImage(canvas, 0, 0, mirror.width, mirror.height);
        ctx.fillStyle = "#0d0a1f";
        ctx.fillRect(0, street, width, height - street);
        ctx.save();
        ctx.beginPath(); ctx.rect(0, street, width, height - street); ctx.clip();
        ctx.globalAlpha = .42;
        ctx.translate(0, street * 2); ctx.scale(1, -1);
        const ratio = mirror.height / height;
        const slices = 14, tall = (height - street) / slices;
        for (let i = 0; i < slices; i++)
        {
            const y = street - (i + 1) * tall * 2.2, wave = still ? 0 : Math.sin(now / 420 + i) * (i * .5);
            ctx.drawImage(mirror, 0, Math.max(0, y) * ratio, mirror.width, tall * 2.2 * ratio, wave, street - (i + 1) * tall, width, tall + .6);
        }
        ctx.restore();

        ctx.strokeStyle = "rgba(200,225,255,.26)";
        ctx.beginPath();
        drops.forEach(drop =>
        {
            ctx.moveTo(drop.x, drop.y); ctx.lineTo(drop.x - drop.l * .22, drop.y + drop.l);
            if (still) return;
            drop.y += drop.v * step; drop.x -= drop.v * step * .22;
            if (drop.y > height) { drop.y = -20; drop.x = Math.random() * width * 1.2; }
        });
        ctx.stroke();
    }

    function loop(now)
    {
        if (!visible) return;
        if (!still) frame = requestAnimationFrame(loop);
        if (now - last < 30) return; // 30 pictures a second is enough for the city
        step = Math.min(4, (now - last) / 16.7); // the same speed on every screen
        last = now;
        began = began || now;
        paint(now);
    }

    function restart() { cancelAnimationFrame(frame); frame = requestAnimationFrame(loop); }

    build();
    restart();

    let lastWidth = innerWidth;
    addEventListener("resize", () =>
    {
        if (innerWidth === lastWidth) return; // phones resize when the address bar hides
        lastWidth = innerWidth;
        build(); restart();
    });

    // stop drawing when the city is off screen
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) restart(); }).observe(canvas);

    return () => { build(); restart(); };
}
