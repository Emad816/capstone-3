// the 3D city behind the page, drawn by the graphics card. on top you look down the street,
// and further down the page the camera goes to street level and out of focus, behind the shelves.
// it opens after the page is on screen, lowers its own quality on a slow computer,
// and the flat city in city.js takes over when 3D is not available

const CITY_LENGTH = 480; // the street repeats after this many meters, so the ride never ends

// what each box in the city is
const KIND = { building: 0, neon: 1, car: 2, glass: 3, sign: 4, trail: 5, hologram: 6, steam: 7, lantern: 8 };

// ---------- the programs that run on the graphics card ----------

const GLSL_SHARED = `#version 300 es
precision highp float;
uniform float uTime, uTravel, uPower, uFlash;
uniform vec3 uEye;

float hash(vec2 p)
{
    uvec2 q = floatBitsToUint(p) * uvec2(1597334677u, 3812015801u);
    uint n = (q.x ^ q.y) * 1597334677u;
    n = (n ^ (n >> 15)) * 2246822519u;
    return float(n ^ (n >> 13)) / 4294967295.;
}

float noise(vec2 p)
{
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// the sky is also the color of the fog, so far buildings melt into it
vec3 sky(vec3 d)
{
    float h = abs(d.y), ahead = pow(max(-d.z, 0.), 5.);
    vec3 c = mix(vec3(.050, .016, .062), vec3(.010, .008, .042), smoothstep(0., .28, h));
    c = mix(c, vec3(.0035, .0045, .019), smoothstep(.2, .75, h));
    c += vec3(.52, .15, .06) * exp(-h * 12.) * (.10 + ahead); // the warm glow every city has at night
    c += vec3(.015, .12, .17) * exp(-h * 7.) * (1. - ahead) * .5;
    return c * mix(.25, 1., uPower);
}`;

const VERTEX_BOX = `${GLSL_SHARED}
layout(location = 0) in vec3 aBox;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aPlace;
layout(location = 3) in vec3 aSize;
layout(location = 4) in vec4 aColor; // red, green, blue, kind
layout(location = 5) in vec3 aMore;  // random number, speed, picture number
uniform mat4 uCamera;
uniform float uFlip;
out vec3 vWorld, vNormal, vBox;
flat out vec3 vSize, vMore;
flat out vec4 vColor;

void main()
{
    int kind = int(aColor.a + .5);
    vec3 p = aBox * aSize;
    vNormal = aNormal;

    if (kind == ${KIND.hologram})
    {
        // the big cart sways in the air over the street
        float turn = sin(uTime * .5) * .5 + .08, c = cos(turn), s = sin(turn);
        p += aPlace;
        p.xz = mat2(c, -s, s, c) * p.xz;
        vWorld = vec3(-3., 50. + sin(uTime * .8) * 1.4, -122.) + p;
    }
    else
    {
        if (kind == ${KIND.car} || kind == ${KIND.glass}) p.xz *= mix(1., .7, aBox.y);
        float z = mod(aPlace.z + uTravel + uTime * aMore.y, ${CITY_LENGTH}.) - ${CITY_LENGTH}. + 34.;
        vWorld = vec3(aPlace.xy, z) + p;
        if (aMore.y != 0. && aPlace.y > 3.) vWorld.y += sin(uTime * 1.3 + aMore.x * 40.) * .35;
    }

    vBox = aBox; vSize = aSize; vMore = aMore; vColor = aColor;
    gl_Position = uCamera * vec4(vWorld.x, vWorld.y * uFlip, vWorld.z, 1.);
}`;

const FRAGMENT_SOLID = `${GLSL_SHARED}
in vec3 vWorld, vNormal, vBox;
flat in vec3 vSize, vMore;
flat in vec4 vColor;
uniform sampler2D uSigns;
out vec4 color;

// a soft-edged box between low and high
float between(float low, float high, float soft, float at) { return smoothstep(low - soft, low + soft, at) * smoothstep(high + soft, high - soft, at); }

// shops along the sidewalk: a bright window with things in it, and a lit board above the door
vec4 shops(vec2 wall, float seed)
{
    float number = floor(wall.x / 7.), x = fract(wall.x / 7.) * 7., pick = hash(vec2(number, seed * 31.)), soft = fwidth(wall.x) * .7 + .02;
    vec3 ink = pick < .3 ? vec3(1., .46, .16) : pick < .55 ? vec3(1., .1, .34) : pick < .8 ? vec3(.1, .6, 1.) : vec3(.45, .25, 1.);
    float glass = between(.35, 6.65, soft, x) * between(.55, 3.6, .04, wall.y) * smoothstep(.03, .03 + soft, abs(fract(x / 1.62) - .5) * 1.62);
    float goods = .3 + .95 * noise(vec2(wall.x * 2.4 + seed * 90., wall.y * 1.8)) * (1.15 - wall.y * .16);
    float board = between(.6, 6.4, soft, x) * between(4.15, 5.05, .03, wall.y);
    float letters = step(.4, hash(floor(vec2(x * 2.7, wall.y * 4.4)) + number)) * between(1.2, 5.8, soft, x) * between(4.32, 4.88, .03, wall.y);
    letters = mix(letters, .35, smoothstep(.12, .5, soft));
    float open = step(.14, hash(vec2(number, seed * 77.)));
    return vec4(open * (ink * glass * goods * goods * .42 + ink * .02 * board + ink * letters * .3), glass);
}

// windows, floor by floor. far away they blend into one even glow, so they never flicker.
// rgb is the light, and the last number says how much of this spot is glass
vec4 windows(vec2 wall, float seed)
{
    float style = fract(seed * 7.13), tone = fract(seed * 5.3), busy = mix(.2, .5, fract(seed * 3.7));
    vec2 cell = style < .35 ? vec2(1.3, 3.1) : style < .7 ? vec2(1.55, 3.) : vec2(2.3, 3.4);
    vec2 gap = style < .35 ? vec2(.05, .2) : vec2(.2, .26);
    vec2 grid = wall / cell, id = floor(grid), f = fract(grid), soft = fwidth(grid) * .75;
    vec2 edge = smoothstep(gap - soft, gap + soft, f) * smoothstep(gap - soft, gap + soft, 1. - f);
    float glass = edge.x * edge.y, far = smoothstep(.3, 1., max(soft.x, soft.y));

    // in an office tower three windows share one lamp, and some floors work late
    vec2 room = vec2(style < .35 ? floor(id.x / 3.) : id.x, id.y);
    float lit = step(1. - busy, hash(room + seed * 57.) * .75 + hash(vec2(id.y, seed * 91.)) * .25) * (.25 + 1.1 * hash(room * 1.7 + seed));
    float blind = hash(id + seed * 13.);
    lit *= (.5 + .7 * f.y) * (blind > .6 ? mix(.22, 1., smoothstep(.02, -.02, f.y - blind + .25)) : 1.);

    vec3 warm = mix(vec3(1., .46, .13), vec3(1., .74, .42), hash(room + 9.));
    vec3 tint = tone < .8 ? warm : tone < .93 ? vec3(.26, .72, 1.) : vec3(1., .13, .42);
    if (hash(room + seed * 7.) > .97) tint = vec3(.1, .8, 1.);
    float area = (1. - gap.x * 2.) * (1. - gap.y * 2.);
    return vec4(tint * mix(glass * lit, area * busy * .5, far), mix(glass, area, far));
}

void main()
{
    int kind = int(vColor.a + .5);
    vec3 ray = normalize(vWorld - uEye), n = normalize(vNormal);
    float distance = length(vWorld - uEye), seed = vMore.x;

    // the power comes back block by block, from far away toward you
    float wake = uPower * 1.5 - (1. - clamp(distance / 300., 0., 1.)) * .5 + (seed - .5) * .16;
    float power = clamp(wake * 3. - 1., 0., 1.);
    if (power < 1.) power *= step(.35, fract(sin(floor(uTime * 24.) * 12.9 + seed * 78.) * 43.7));

    vec3 c;
    if (kind == ${KIND.building})
    {
        bool side = abs(n.x) > .5;
        vec2 wall = vec2(side ? vBox.z * vSize.z : vBox.x * vSize.x, vWorld.y);
        float width = side ? vSize.z : vSize.x, top = (1. - vBox.y) * vSize.y;

        // concrete with stains and panel lines
        float panel = smoothstep(.0, .05, abs(fract(wall.y / 3.1) - .5) * .4) * .3 + .7;
        c = vec3(.0085, .0075, .0145) * (.45 + 1.1 * noise(wall * .3 + seed * 40.)) * panel;
        if (abs(n.y) < .5)
        {
            vec2 spot = wall + vec2(width * .5, 0.);
            vec4 light = vBox.y * vSize.y < 5.4 && vWorld.y < 5.4 && abs(vWorld.x) < 19. ? shops(spot, seed) : windows(spot, seed);
            c = mix(c, vec3(.002, .003, .007), light.a) + light.rgb * power;

            // light from the street and the signs climbs up the walls
            float lamp = fract(seed * 11.);
            vec3 street = lamp < .25 ? vec3(1., .36, .10) : lamp < .62 ? vec3(1., .06, .30) : vec3(.03, .5, 1.);
            c += street * (exp(-vWorld.y * .12) * .10 + noise(wall * .07 + seed * 20.) * exp(-vWorld.y * .03) * .035) * power * (1. - light.a * .7);

            // some towers have a lit crown or lit corners
            float trim = fract(seed * 17.3), fine = fwidth(top) + .05;
            vec3 glow = fract(seed * 23.) < .3 ? vec3(.05, .75, 1.) : fract(seed * 23.) < .62 ? vec3(1., .07, .28) : vec3(1., .5, .1);
            if (trim > .7) c += glow * (smoothstep(.22 + fine, .22, abs(top - .7)) * 2.6 + exp(-abs(top - .7) * .9) * .22) * power;
            float corner = width * .5 - abs(side ? vBox.z * vSize.z : vBox.x * vSize.x);
            if (trim > .9) c += glow * (smoothstep(.16 + fwidth(corner), .16, corner) * 1.8 + exp(-corner * 1.4) * .12) * power;

            // glass mirrors the sky, wet concrete only a little
            float shine = pow(1. - abs(dot(ray, n)), 3.);
            c += sky(reflect(ray, n)) * mix(.02 + shine * .25, .16 + shine * .8, light.a);
        }
        else c += vec3(.02, .008, .03);
    }
    else if (kind == ${KIND.neon})
    {
        float hum = seed > .9 ? step(.12, fract(sin(floor(uTime * 13.) + seed * 50.) * 91.)) : 1.;
        c = vColor.rgb * 2.6 * hum * power;
    }
    else if (kind == ${KIND.sign})
    {
        c = vec3(.008);
        if (n.z > .5)
        {
            vec2 at = vec2(vBox.x + .5, 1. - vBox.y);
            vec2 spot = vMore.z < 7.5 ? vec2((vMore.z + at.x) / 8., at.y / 3.)
                : vec2((mod(vMore.z - 8., 2.) + at.x) * .5, (2. + floor((vMore.z - 8.) / 2.) + at.y) / 6.);
            float hum = seed > .8 ? .55 + .45 * step(.2, fract(sin(floor(uTime * 11.) + seed * 70.) * 57.)) : 1.;
            c += texture(uSigns, spot).rgb * 3.6 * hum * power;
        }
    }
    else
    {
        // cars: white lights come toward you, red lights drive away
        c = vec3(.007, .007, .014) + sky(reflect(ray, n)) * .55;
        if (kind == ${KIND.glass}) c = sky(reflect(ray, n)) * 1.3 + vec3(.01, .05, .07);
        else
        {
            float lamp = smoothstep(.2, .26, abs(vBox.x)) * smoothstep(.3, .4, vBox.y) * smoothstep(.8, .7, vBox.y);
            if (n.z > .5) c += (vMore.y < 0. ? vec3(1., .02, .04) : vec3(1., .86, .62)) * lamp * 6.;
            if (n.y < -.5)
            {
                // from below you see four round engines and a thin light along each side
                float engine = length((abs(vBox.xz) - vec2(.24, .32)) * vec2(1., 2.1));
                c += vColor.rgb * (smoothstep(.10, .04, engine) * 2.2 + smoothstep(.03, .012, abs(abs(vBox.x) - .45)) * 1.3);
            }
            else c += vColor.rgb * smoothstep(.16, .06, vBox.y) * 1.5;
        }
    }

    float fog = 1. - exp(-pow(distance * .0042, 1.9));
    if (kind != ${KIND.building}) fog *= .82; // neon shines through the fog
    color = vec4(mix(c, sky(ray), fog), 1.);
}`;

const FRAGMENT_GLOW = `${GLSL_SHARED}
in vec3 vWorld, vNormal, vBox;
flat in vec3 vSize, vMore;
flat in vec4 vColor;
uniform sampler2D uSigns;
out vec4 color;

void main()
{
    float distance = length(vWorld - uEye);
    vec3 c;
    if (int(vColor.a + .5) == ${KIND.trail})
    {
        float tail = vMore.y < 0. ? .5 - vBox.z : vBox.z + .5; // bright at the car, gone at the end
        c = vColor.rgb * tail * tail * 1.5 * exp(-distance * .004);
    }
    else if (int(vColor.a + .5) == ${KIND.lantern})
    {
        // a paper lantern: round, brighter in the middle, with thin rings of wire
        vec2 p = vec2(vBox.x, vBox.y - .5) * 2.;
        float round = length(p), rings = vSize.x > .6 ? .72 + .28 * smoothstep(.0, .3, abs(fract(p.y * 3.5) - .5) * 2. * .9) : 1.;
        c = vNormal.z > .5 ? mix(vColor.rgb, vColor.rgb + vec3(.5, .32, .12), smoothstep(.75, 0., round)) * smoothstep(1., .9, round) * rings * 1.5 * uPower * exp(-distance * .006) : vec3(0);
    }
    else if (int(vColor.a + .5) == ${KIND.steam})
    {
        // steam from the vents, lit by the shops next to it
        float drift = (noise(vec2(vBox.y * 2.5 - uTime * .35, vMore.x * 9.)) - .5) * vBox.y * 1.1;
        float body = smoothstep(.12 + vBox.y * .36, 0., abs(vBox.x + drift)) * smoothstep(0., .12, vBox.y) * smoothstep(1., .25, vBox.y);
        float puff = noise(vec2(vBox.x * 3. + vMore.x * 30., vBox.y * 3.5 - uTime * .5)) * .65 + noise(vec2(vBox.x * 7., vBox.y * 8. - uTime * .9) + vMore.x * 50.) * .35;
        c = vNormal.z > .5 ? vColor.rgb * body * puff * puff * .8 * uPower * exp(-distance * .012) * smoothstep(6., 16., distance) : vec3(0);
    }
    else
    {
        // the store's cart: neon in the air, with thin lines running through it and a slip now and then
        float line = .8 + .2 * sin(vWorld.y * 5. - uTime * 6.), slip = step(.97, fract(sin(floor(uTime * 9.)) * 437.));
        vec2 at = vec2(vBox.x + .5 + slip * .02 * sin(vBox.y * 40.), 1. - vBox.y);
        c = vNormal.z > .5 ? texture(uSigns, vec2(at.x * .5, (2. + at.y) / 3.)).rgb * 2.4 * line * (1. - slip * .4) * uPower : vec3(0);
    }
    color = vec4(c, 1.);
}`;

const VERTEX_SCREEN = `#version 300 es
out vec2 vSpot;
void main() { vSpot = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(vSpot * 2. - 1., 1., 1.); }`;

const FRAGMENT_SKY = `${GLSL_SHARED}
in vec2 vSpot;
uniform vec3 uRight, uUp, uAhead;
out vec4 color;

void main()
{
    vec2 at = vSpot * 2. - 1.;
    vec3 d = normalize(uAhead + uRight * at.x + uUp * at.y);
    d.y = abs(d.y); // the wet street shows the same sky upside down
    vec3 c = sky(d);

    // low clouds, lit from below by the city
    vec2 cloud = d.xz / (d.y + .16) * 1.5 + uTime * .012;
    float cover = noise(cloud) * .6 + noise(cloud * 2.3 + 7.) * .3 + noise(cloud * 5.1) * .1;
    cover = smoothstep(.42, .85, cover) * smoothstep(.02, .3, d.y);
    c += vec3(.085, .028, .055) * cover * (.4 + uPower * .6);
    c += vec3(.45, .5, .9) * uFlash * (cover * 1.3 + .05);

    // searchlights
    float along = atan(d.x, -d.z);
    for (int i = 0; i < 3; i++)
    {
        float lean = sin(uTime * (.17 + float(i) * .05) + float(i) * 2.1) * .5, foot = -.5 + float(i) * .55;
        float beam = smoothstep(.014 + d.y * .035, 0., abs(along - foot - lean * d.y));
        c += (i == 1 ? vec3(1., .75, .2) : vec3(.12, .8, 1.)) * beam * .085 * exp(-d.y * 1.9) * uPower;
    }
    color = vec4(c, 1.);
}`;

const VERTEX_STREET = `${GLSL_SHARED}
uniform mat4 uCamera;
out vec3 vWorld;
void main()
{
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vWorld = vec3((corner.x - .5) * 700., 0., mix(-${CITY_LENGTH + 120}., 40., corner.y));
    gl_Position = uCamera * vec4(vWorld, 1.);
}`;

const FRAGMENT_STREET = `${GLSL_SHARED}
in vec3 vWorld;
uniform sampler2D uMirror;
uniform vec2 uScreen;
out vec4 color;

void main()
{
    vec3 ray = normalize(vWorld - uEye);
    float distance = length(vWorld - uEye), near = clamp(26. / distance, 0., 1.);
    vec2 road = vec2(vWorld.x, vWorld.z - uTravel);

    // puddles are smooth like a mirror, the asphalt between them smears the lights
    float puddle = smoothstep(.42, .62, noise(road * vec2(.16, .09)) * .7 + noise(road * .5) * .3);
    vec2 wave = vec2(noise(road * 2.1 + uTime * .9), noise(road * 2.6 - uTime * .7)) - .5;
    vec2 at = gl_FragCoord.xy / uScreen + wave * mix(.03, .008, puddle) * near;
    float smear = mix(.03, .005, puddle);

    vec3 light = vec3(0);
    float total = 0.;
    for (int i = 0; i < 7; i++)
    {
        float off = float(i) - 3., weight = exp(-off * off * .16);
        light += texture(uMirror, at + vec2(0., off * smear)).rgb * weight;
        total += weight;
    }
    light /= total;

    float shine = mix(.3, 1., pow(1. - max(-ray.y, 0.), 3.));
    vec3 c = vec3(.005, .005, .010) * (.6 + noise(road * 6.) * .8) + light * shine * mix(.55, .95, puddle);

    // the shops light up the sidewalks
    float walk = smoothstep(11.6, 11.9, abs(road.x)), along = noise(vec2(road.y * .14, step(0., road.x) * 9.));
    vec3 shop = mix(vec3(1., .14, .32), mix(vec3(1., .45, .14), vec3(.1, .6, 1.), smoothstep(.7, .85, along)), smoothstep(.2, .4, along));
    c += shop * (walk * .10 + exp(-max(11.9 - abs(road.x), 0.) * .55) * .045) * uPower * (.6 + noise(road * 2.) * .5);

    // lane lines
    float fine = fwidth(road.x) + .02;
    float dash = step(fract(road.y / 9.), .45) * smoothstep(.09 + fine, .09, abs(abs(road.x) - 4.6));
    c += vec3(.5, .7, .9) * dash * .22 * uPower * near;

    color = vec4(mix(c, sky(ray), 1. - exp(-pow(distance * .0042, 1.9))), 1.);
}`;

const FRAGMENT_BRIGHT = `#version 300 es
precision highp float;
in vec2 vSpot;
uniform sampler2D uPicture;
uniform vec2 uStep;
uniform float uCut;
out vec4 color;
void main()
{
    vec3 c = vec3(0);
    for (int i = 0; i < 4; i++) c += min(texture(uPicture, vSpot + uStep * (vec2(i & 1, i >> 1) * 2. - 1.)).rgb, vec3(6));
    c *= .25;
    float top = max(c.r, max(c.g, c.b));
    color = vec4(c * max(top - uCut, 0.) / max(top, .0001), 1.);
}`;

const FRAGMENT_BLUR = `#version 300 es
precision highp float;
in vec2 vSpot;
uniform sampler2D uPicture;
uniform vec2 uStep;
out vec4 color;
void main()
{
    vec3 c = texture(uPicture, vSpot).rgb * .227;
    c += (texture(uPicture, vSpot + uStep * 1.385).rgb + texture(uPicture, vSpot - uStep * 1.385).rgb) * .316;
    c += (texture(uPicture, vSpot + uStep * 3.231).rgb + texture(uPicture, vSpot - uStep * 3.231).rgb) * .0703;
    color = vec4(c, 1.);
}`;

// out of focus, like a photo at night: every light turns into a soft round disc
const FRAGMENT_SOFT = `#version 300 es
precision highp float;
in vec2 vSpot;
uniform sampler2D uPicture;
uniform float uShape;
out vec4 color;
void main()
{
    vec3 c = vec3(0);
    float total = 0.;
    for (int i = 0; i < 40; i++)
    {
        float turn = float(i) * 2.39996, far = sqrt((float(i) + .5) / 40.);
        vec3 light = min(texture(uPicture, vSpot + vec2(cos(turn) / uShape, sin(turn)) * far * .0095).rgb, vec3(8));
        float weight = .7 + .3 * far; // the rim of a disc is a little brighter
        c += light * weight;
        total += weight;
    }
    color = vec4(c / total, 1.);
}`;

const FRAGMENT_FINAL = `#version 300 es
precision highp float;
in vec2 vSpot;
uniform sampler2D uPicture, uGlow, uHaze, uSoft;
uniform float uTime, uRush, uShape, uStore;
out vec4 color;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

float rain(vec2 at, float size, float speed)
{
    at.x += at.y * .13;
    at *= vec2(size * uShape, size * .055);
    float column = floor(at.x), start = hash(vec2(column, size));
    at.y += uTime * speed * (.8 + start * .4) + start * 17.;
    float drop = hash(vec2(column, floor(at.y)));
    vec2 f = fract(at);
    return step(.8, drop) * smoothstep(.5, .0, abs(f.x - .5) * 3.2) * smoothstep(0., .5, f.y) * smoothstep(.62, .5, f.y);
}

// rain on the window you look through. every drop is a small lens that turns the city around
vec3 sitting(vec2 at, float size)
{
    vec2 grid = vec2(at.x * uShape, at.y) * size, id = floor(grid);
    float r = hash(id + size), r2 = hash(id * 1.7 + 3.1), age = fract(uTime * (.02 + r * .03) + r2);
    if (r < .5) return vec3(0);
    float wide = (.08 + .2 * fract(r * 31.7)) * smoothstep(0., .05, age) * smoothstep(1., .6, age);
    vec2 p = (fract(grid) - .5 - (vec2(r2, fract(r * 17.3)) - .5) * .5) / max(wide, .001);
    float inside = smoothstep(1., .7, length(p));
    return vec3(p, 1.) * inside;
}

vec3 sliding(vec2 at, float columns)
{
    float x = at.x * uShape * columns, column = floor(x), r = hash(vec2(column, 7.));
    if (r < .45) return vec3(0);
    float run = fract(uTime * (.02 + r * .035) + r * 9.), y = 1.12 - run * 1.25 - sin(run * 34. + r * 20.) * .013;
    float side = fract(x) - .5 - (sin(at.y * 21. + r * 40.) * .10 + sin(at.y * 8. + r * 20.) * .12);
    vec2 p = vec2(side, (at.y - y) * columns * .8) / .17;
    p.y *= p.y > 0. ? .55 : 1.;
    float head = smoothstep(1., .65, length(p));
    // it leaves small beads behind
    float beads = columns * 2.6, row = floor(at.y * beads);
    vec2 q = vec2(side, fract(at.y * beads) - .5) / (.04 + .06 * hash(vec2(row, column)));
    float small = smoothstep(1., .5, length(q)) * step(y, at.y) * smoothstep(y + .42, y, at.y);
    return vec3(p, 1.) * head + vec3(q * .7, 1.) * small * (1. - head);
}

void main()
{
    vec3 wet = sitting(vSpot, 21.) + sitting(vSpot + .37, 37.) * .8 + sliding(vSpot, 13.);
    vec2 at = vSpot - wet.xy * .03 * (1. - uRush * .8);

    // the lens splits the colors a little at the edges, and more while you speed up
    vec2 away = at - vec2(.42, .5), split = away * dot(away, away) * (.006 + uRush * .05);
    vec3 c = vec3(texture(uPicture, at + split).r, texture(uPicture, at).g, texture(uPicture, at - split).b);

    // behind the shelves only the raindrops stay sharp
    if (uStore > 0.) c = mix(c, texture(uSoft, at).rgb, uStore * (1. - wet.z * .7));

    // speed lines
    if (uRush > .01) for (int i = 1; i < 7; i++) c += texture(uGlow, at - away * float(i) * .045 * uRush).rgb * .16 * uRush;

    c += texture(uGlow, at).rgb * mix(.26, .15, uStore) + texture(uHaze, at).rgb * mix(.10, .14, uStore);
    c += vec3(.62, .66, .85) * (rain(vSpot, 130., 1.3) * .035 + rain(vSpot, 62., 1.) * .045);
    c = c * (1. - wet.z * .12) + vec3(.9, .8, .75) * smoothstep(.35, .95, dot(wet.xy, vec2(-.6, .75))) * .05; // a light point on every drop
    c += vec3(1., .42, .14) * .022 * smoothstep(.95, 0., length((vSpot - vec2(.02, .02)) * vec2(1., 1.1)));    // the lamp in the shop behind you

    // film curve on the brightest part only, so a strong light stays orange or pink instead of turning white
    c *= 1.35;
    float top = max(max(c.r, max(c.g, c.b)), .0001), film = (top * (2.51 * top + .03)) / (top * (2.43 * top + .59) + .14);
    c = mix(c / top, vec3(1.), smoothstep(2.2, 9., top) * .75) * min(film, 1.);
    c = max(mix(vec3(dot(c, vec3(.3, .6, .1))), c, 1.12), 0.);
    c = mix(c, c * c * (3. - 2. * c), .3); // deeper shadows
    // the first page is a dark night: everything sinks into the shadow except the tubes and a few windows
    c = mix(pow(c, vec3(1.5)) * vec3(.53, .63, .90), c, uStore);
    c = pow(c, vec3(1. / 2.2));
    c *= 1. - dot(vSpot - .5, vSpot - .5) * mix(1., .45, uStore);
    // behind the shelves it is a colder and darker street, so the products stand out
    c = mix(c, (c * .55 + dot(c, vec3(.3, .5, .2)) * .45) * vec3(.40, .56, .96), uStore);
    color = vec4(c + (hash(vSpot * 900. + fract(uTime)) - .5) * .025, 1.);
}`;

// ---------- what stands in the city ----------

const NEON = [[.04, .7, .95], [1, .06, .26], [1, .5, .08], [1, .3, .06]];

function planCity()
{
    const r = seeded(2077), solid = [], glow = [];
    const pick = list => list[Math.floor(r() * list.length)];
    const box = (list, place, size, color, kind, more = [r(), 0, 0]) => list.push(...place, ...size, ...color, kind, ...more);

    // three rows of towers on each side, taller as they get farther from the street
    const rows = [{ x: 15, wide: [13, 20], high: [20, 62] }, { x: 44, wide: [18, 28], high: [48, 118] }, { x: 86, wide: [24, 40], high: [70, 175] }];
    for (const side of [-1, 1]) rows.forEach((row, depth) =>
    {
        for (let z = 0; z < CITY_LENGTH - 14;)
        {
            const long = Math.min(spread(r, 14, 27), CITY_LENGTH - z), wide = spread(r, ...row.wide), high = spread(r, ...row.high);
            const wall = row.x + r() * 3, x = side * (wall + wide / 2), middle = z + long / 2, front = z + long;
            box(solid, [x, 0, middle], [wide, high, long], [0, 0, 0], KIND.building);

            // many towers get a smaller tower on top, and an antenna
            if (r() < .55)
            {
                const more = high * spread(r, .15, .5);
                box(solid, [x, high, middle], [wide * .66, more, long * .66], [0, 0, 0], KIND.building);
                if (r() < .6) box(solid, [x, high + more, middle], [.3, spread(r, 6, 16), .3], [1, .03, .08], KIND.neon);
            }

            // signs hang out over the sidewalk, and big ones face you from the taller towers
            if (depth === 0) for (let i = 0; i < 2; i++) if (r() < .72)
            {
                const tall = spread(r, 8, 15);
                box(solid, [side * (wall - tall * .135), spread(r, 5, Math.max(6, high - tall - 3)), z + long * (.25 + i * .5)], [tall * .27, tall, .5], [0, 0, 0], KIND.sign, [r(), 0, Math.floor(r() * 8)]);
            }
            if (depth === 1 && r() < .5)
            {
                const across = wide * .9;
                box(solid, [x, high - across * .5 - 3, front + .4], [across, across * .5, .6], [0, 0, 0], KIND.sign, [r() * .8, 0, 8 + Math.floor(r() * 4)]);
            }
            z += long + (r() < .16 ? spread(r, 7, 13) : .4);
        }
    });

    // light strips along both sidewalks, and bridges of light over the street
    for (let z = 0; z < CITY_LENGTH; z += 20)
    {
        box(solid, [-11.4, .12, z + 9], [.16, .16, 18], NEON[0], KIND.neon, [.1, 0, 0]);
        box(solid, [11.4, .12, z + 9], [.16, .16, 18], NEON[1], KIND.neon, [.1, 0, 0]);
    }
    for (let z = 30; z < CITY_LENGTH; z += 96)
    {
        const color = pick(NEON), y = spread(r, 24, 33);
        box(solid, [0, y, z], [31, .3, .3], color, KIND.neon, [.2, 0, 0]);
        box(solid, [0, y + 2.6, z], [31, .3, .3], color, KIND.neon, [.2, 0, 0]);
    }

    // traffic on the street and in the air. each car pulls a trail of light
    const addCar = (x, y, speed, big) =>
    {
        const z = r() * CITY_LENGTH, color = pick(NEON), long = 4.6 * big, tail = spread(r, 9, 22);
        const lights = speed < 0 ? [1, .04, .1] : [.95, .8, .55];
        box(solid, [x, y, z], [2.1 * big, .8 * big, long], color, KIND.car, [r(), speed, 0]);
        box(solid, [x, y + .78 * big, z], [1.4 * big, .5 * big, long * .5], [0, 0, 0], KIND.glass, [r(), speed, 0]);
        for (const lamp of [-.72, .72])
        {
            box(glow, [x + lamp * big, y + .4 * big, z + (speed < 0 ? 1 : -1) * (long + tail) / 2], [.16, .1, tail], lights, KIND.trail, [r(), speed, 0]);
        }
    };
    for (let i = 0; i < 22; i++) addCar(i % 2 ? pick([2.4, 7.2]) : pick([-2.4, -7.2]), .25, i % 2 ? -spread(r, 8, 13) : spread(r, 6, 11), 1);
    for (let i = 0; i < 28; i++) addCar((i % 2 ? 1 : -1) * spread(r, 2.5, 10), pick([29, 35, 43, 52]) + r() * 2, i % 2 ? -spread(r, 9, 18) : spread(r, 7, 14), 1.15);

    // strings of lamps and paper lanterns from house to house
    for (let z = 8; z < CITY_LENGTH; z += 24)
    {
        const high = spread(r, 14.5, 17.5), sag = spread(r, 1.6, 2.8), lean = spread(r, -5, 5), count = 21;
        for (let i = 0; i <= count; i++)
        {
            const part = i / count * 2 - 1, y = high - sag * (1 - part * part), at = [part * 15.5, y, z + part * lean], lantern = i % 4 === 2;
            if (lantern) box(glow, [at[0], y - 1.3, at[2]], [1.15, 1.3, .02], pick([[1, .34, .07], [1, .34, .07], [1, .13, .1]]), KIND.lantern);
            else box(glow, at, [.3, .3, .02], [1, .55, .2], KIND.lantern);
        }
    }
    for (let z = 10; z < CITY_LENGTH; z += 31)
    {
        const side = r() < .5 ? -1 : 1;
        box(glow, [side * spread(r, 9.5, 12.5), 0, z], [spread(r, 6, 9), spread(r, 8, 13), .1], pick([[1, .5, .22], [1, .42, .3], [.45, .6, .9]]), KIND.steam);
    }

    // the store's cart hangs in the air at the end of the street
    box(glow, [0, -20, 0], [46, 46, .1], [1, 1, 1], KIND.hologram);

    // what stands still is sorted from the end of the street to the start, and traffic comes last (see drawSolid)
    const split = list => Array.from({ length: list.length / 13 }, (_, i) => list.slice(i * 13, i * 13 + 13));
    const parts = split(solid), fixed = parts.filter(part => !part[11]).sort((a, b) => b[2] - a[2] || Math.abs(a[0]) - Math.abs(b[0]));
    return {
        solid: new Float32Array([...fixed, ...parts.filter(part => part[11])].flat()),
        places: fixed.map(part => part[2]),
        glow: new Float32Array(glow)
    };
}

// every neon sign in the city, drawn once on one sheet
function drawSigns()
{
    const sheet = document.createElement("canvas");
    sheet.width = 1024; sheet.height = 1536;
    const c = sheet.getContext("2d"), inks = ["#ff8a2b", "#ff2e6e", "#29d8f0", "#ffc21f"];
    c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";

    const frame = (x, y, w, h, ink) =>
    {
        c.save();
        c.beginPath(); c.rect(x, y, w, h); c.clip();
        const back = c.createRadialGradient(x + w / 2, y + h / 2, 10, x + w / 2, y + h / 2, h * .62);
        back.addColorStop(0, "#1b1029"); back.addColorStop(1, "#08050f");
        c.fillStyle = back; c.fillRect(x, y, w, h);
        tube(() => c.strokeRect(x + 11, y + 11, w - 22, h - 22), ink, 6);
    };

    // a real tube: soft light on the panel, colored glass, and an almost white core
    const tube = (draw, ink, thick) =>
    {
        c.strokeStyle = ink;
        c.shadowColor = ink; c.shadowBlur = thick * 5; c.lineWidth = thick; c.globalAlpha = .9; draw();
        c.shadowBlur = 0; c.globalAlpha = 1; draw();
        c.strokeStyle = "#fff"; c.globalAlpha = .8; c.lineWidth = thick * .36; draw();
        c.globalAlpha = 1;
    };

    ["ARCADE", "OPEN", "PLAY", "LEVEL", "GAMES", "24H", "CO-OP", "BONUS"].forEach((word, i) =>
    {
        frame(i * 128, 0, 128, 512, inks[i % 4]);
        const tall = 450 / word.length;
        c.font = `800 ${Math.min(tall * 1.12, 120)}px "Saira Extra Condensed", sans-serif`;
        [...word].forEach((letter, n) => tube(() => c.strokeText(letter, i * 128 + 64, 34 + tall * (n + .5)), inks[i % 4], 5));
        c.restore();
    });
    [config.storeName, "PRESS START", "NEXT LEVEL", "INSERT COIN"].forEach((words, i) =>
    {
        const x = i % 2 * 512, y = 512 + Math.floor(i / 2) * 256;
        frame(x, y, 512, 256, inks[(i + 2) % 4]);
        c.font = `800 150px "Saira Extra Condensed", sans-serif`;
        tube(() => c.strokeText(words, x + 256, y + 136, 450), inks[(i + 2) % 4], 7);
        c.restore();
    });

    // the store's cart, with a moon in it
    c.fillStyle = "#000"; c.fillRect(0, 1024, 1024, 512);
    c.lineCap = "round";
    const line = (points, ink, thick = 9) => tube(() => { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y + 1024) : c.moveTo(x, y + 1024)); c.stroke(); }, ink, thick);
    line([[42, 92], [104, 92], [176, 356], [418, 356]], "#ffa733", 11);
    line([[126, 146], [474, 146], [424, 300], [163, 300]], "#29d8f0", 11);
    for (const x of [200, 268, 336, 404]) line([[x, 158], [x + (300 - x) * .13, 290]], "#29d8f0", 6);
    line([[146, 222], [444, 222]], "#29d8f0", 6);
    for (const x of [208, 386]) tube(() => { c.beginPath(); c.arc(x, 1024 + 420, 27, 0, Math.PI * 2); c.stroke(); }, "#ff2e6e", 10);
    tube(() => { c.beginPath(); c.arc(318, 1024 + 74, 44, .75, 4.6); c.arc(340, 1024 + 60, 38, 4.05, 1.25, true); c.closePath(); c.stroke(); }, "#ffd84a", 7);
    return sheet;
}

// ---------- the camera ----------

const vectors = {
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    scale: (a, n) => a.map(v => v * n)
};

function aim(eye, turn, tilt, roll, lens, shape)
{
    const { cross, dot, scale } = vectors;
    const ahead = [Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), -Math.cos(turn) * Math.cos(tilt)];
    const flat = [Math.cos(turn), 0, Math.sin(turn)], above = cross(flat, ahead);
    const right = flat.map((v, i) => v * Math.cos(roll) + above[i] * Math.sin(roll)), up = cross(right, ahead);
    const near = .5, far = 900, a = (far + near) / (near - far), b = 2 * far * near / (near - far), x = 1 / (lens * shape), y = 1 / lens;
    const [rx, ry, rz] = right, [ux, uy, uz] = up, [fx, fy, fz] = ahead;
    const er = -dot(right, eye), eu = -dot(up, eye), ef = dot(ahead, eye);

    return {
        matrix: new Float32Array([
            rx * x, ux * y, -fx * a, fx,
            ry * x, uy * y, -fy * a, fy,
            rz * x, uz * y, -fz * a, fz,
            er * x, eu * y, ef * a + b, -ef]),
        right: scale(right, lens * shape), up: scale(up, lens), ahead
    };
}

// ---------- running it ----------

function startCity3d(canvas, giveUp)
{
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
    if (!gl) return null;

    // colors brighter than white make the glow look real, so use them when the graphics card can
    const deep = Boolean(gl.getExtension("EXT_color_buffer_float"));
    const format = deep ? gl.R11F_G11F_B10F : gl.RGBA8;
    const samples = Math.min(4, ...[gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)?.[0] ?? 0]);
    const quick = gl.getExtension("KHR_parallel_shader_compile");

    const sources = {
        solid: [VERTEX_BOX, FRAGMENT_SOLID], glow: [VERTEX_BOX, FRAGMENT_GLOW], sky: [VERTEX_SCREEN, FRAGMENT_SKY],
        street: [VERTEX_STREET, FRAGMENT_STREET], bright: [VERTEX_SCREEN, FRAGMENT_BRIGHT], blur: [VERTEX_SCREEN, FRAGMENT_BLUR], soft: [VERTEX_SCREEN, FRAGMENT_SOFT], final: [VERTEX_SCREEN, FRAGMENT_FINAL]
    };
    const programs = {};
    for (const [name, [vertex, fragment]] of Object.entries(sources))
    {
        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]])
        {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        programs[name] = { program, spots: {} };
    }

    let ready = false, stopped = false, visible = true, frame = 0, last = 0, clock = 0, travel = 0, power = 0, rush = 0, flash = 0, nextFlash = 6;
    let width = 0, height = 0, sets = {}, inside = 0, walked = 0; // inside: 0 on top of the page, 1 behind the shelves
    let quality = 1, slow = 0, counted = 0, before = Infinity, settled = false;
    let solid, places, glow, signs;
    const lean = { x: 0, y: 0, toX: 0, toY: 0 };

    // sets the values of a program by their name
    function use(name, values)
    {
        const { program, spots } = programs[name];
        gl.useProgram(program);
        for (const [key, value] of Object.entries(values))
        {
            const spot = spots[key] ??= gl.getUniformLocation(program, key);
            if (value.length === 16) gl.uniformMatrix4fv(spot, false, value);
            else if (value.length === 3) gl.uniform3fv(spot, value);
            else if (value.length === 2) gl.uniform2fv(spot, value);
            else if (value.picture !== undefined) gl.uniform1i(spot, value.picture);
            else gl.uniform1f(spot, value);
        }
    }

    function show(slot, picture)
    {
        gl.activeTexture(gl.TEXTURE0 + slot);
        gl.bindTexture(gl.TEXTURE_2D, picture);
        return { picture: slot };
    }

    function boxes(data)
    {
        const shape = [], sides = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
        for (const n of sides)
        {
            const u = [n[1], n[2], n[0]], v = vectors.cross(n, u);
            for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]])
            {
                const p = n.map((value, i) => (value + u[i] * a + v[i] * b) / 2);
                shape.push(p[0], p[1] + .5, p[2], ...n);
            }
        }

        const list = gl.createVertexArray();
        gl.bindVertexArray(list);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape), gl.STATIC_DRAW);
        [0, 1].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); });
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        [2, 3, 4, 5].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); });
        return { list, buffer, count: data.length / 13 };
    }

    function drawBoxes({ list, buffer, count }, from = 0, to = count)
    {
        if (to <= from) return;
        gl.bindVertexArray(list);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        [[2, 3, 0], [3, 3, 12], [4, 4, 24], [5, 3, 40]].forEach(([i, size, offset]) => gl.vertexAttribPointer(i, size, gl.FLOAT, false, 52, from * 52 + offset));
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, to - from);
        gl.bindVertexArray(null);
    }

    // nearest first, so the graphics card never paints a wall that ends up behind another one.
    // the street is a loop, so "nearest" moves through the sorted list while you travel
    function drawSolid()
    {
        const nearest = CITY_LENGTH - (travel + walked) % CITY_LENGTH, fixed = places.length;
        const found = places.findIndex(place => place < nearest), start = found < 0 ? fixed : found;
        drawBoxes(solid, start, fixed);
        drawBoxes(solid, 0, start);
        drawBoxes(solid, fixed); // traffic
    }

    function target(w, h, depth = false)
    {
        const picture = gl.createTexture(), buffer = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D, picture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
        for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
        gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
        const made = { picture, buffer, w, h, extra: [] };
        if (depth) made.extra.push(store(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24, w, h, 0));
        return made;
    }

    function store(place, kind, w, h, count)
    {
        const memory = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, memory);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, count, kind, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, memory);
        return memory;
    }

    // all the pictures one frame needs. behind the shelves a small set is enough, because it is out of focus there
    function makeSet(w, h)
    {
        // the smooth picture has several samples per pixel, so straight edges have no steps
        const smooth = { buffer: gl.createFramebuffer(), w, h, extra: [] }, count = quality > .7 ? samples : 0;
        gl.bindFramebuffer(gl.FRAMEBUFFER, smooth.buffer);
        smooth.extra.push(store(gl.COLOR_ATTACHMENT0, format, w, h, count), store(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24, w, h, count));

        const part = (n, depth) => target(Math.max(2, Math.ceil(w / n)), Math.max(2, Math.ceil(h / n)), depth);
        return { smooth, scene: part(1), mirror: part(2, true), glowA: part(4), glowB: part(4), hazeA: part(12), hazeB: part(12), softA: part(3), softB: part(3) };
    }

    function resize()
    {
        if (!ready || stopped) return;
        const box = canvas.getBoundingClientRect();
        if (!box.width) return;
        const scale = Math.min(devicePixelRatio || 1, 1.25, 1360 / box.width) * quality;
        const w = Math.max(2, Math.round(box.width * scale)), h = Math.max(2, Math.round(box.height * scale));
        if (w === width && h === height) return;
        width = canvas.width = w; height = canvas.height = h;

        for (const set of Object.values(sets)) for (const old of Object.values(set))
        {
            if (old.picture) gl.deleteTexture(old.picture);
            gl.deleteFramebuffer(old.buffer);
            old.extra.forEach(memory => gl.deleteRenderbuffer(memory));
        }
        sets = {};
        if (still) paint();
    }

    const into = to => { gl.bindFramebuffer(gl.FRAMEBUFFER, to?.buffer ?? null); gl.viewport(0, 0, to?.w ?? width, to?.h ?? height); };
    const fill = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

    function blur(from, helper, wide)
    {
        into(helper); use("blur", { uPicture: show(0, from.picture), uStep: [wide / from.w, 0] }); fill();
        into(from); use("blur", { uPicture: show(0, helper.picture), uStep: [0, wide / from.h] }); fill();
    }

    function paint()
    {
        const shape = width / height, wide = shape > 1, down = inside * inside * (3 - 2 * inside);
        const eye = [Math.sin(clock * .21) * 1.6 + lean.x * 2.2, 8.5 + Math.sin(clock * .33) * .7 - down * 4.2 - lean.y * 1.5, 0];
        const camera = aim(eye, (wide ? .13 : 0) * (1 - down) + lean.x * .11, .155 - down * .06 - lean.y * .05, -lean.x * .025, (wide ? .6 : .82) + rush * .32, shape);
        const world = { uCamera: camera.matrix, uTime: clock, uTravel: (travel + walked) % (CITY_LENGTH * 8), uPower: power, uFlash: flash, uEye: eye };

        const soft = Math.min(1, Math.max(0, (inside - .25) / .6));
        const set = soft === 1 ? sets.small ??= makeSet(Math.ceil(width * .5), Math.ceil(height * .5)) : sets.full ??= makeSet(width, height);
        const { smooth, scene, mirror, glowA, glowB, hazeA, hazeB, softA, softB } = set;

        const city = flip =>
        {
            gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.frontFace(flip < 0 ? gl.CW : gl.CCW);
            use("solid", { ...world, uFlip: flip, uSigns: show(0, signs) });
            drawSolid();
            gl.disable(gl.CULL_FACE);
        };
        const sky = () => { gl.depthFunc(gl.LEQUAL); use("sky", { ...world, uRight: camera.right, uUp: camera.up, uAhead: camera.ahead }); fill(); }; // only where nothing stands in front of it
        const lights = flip =>
        {
            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
            use("glow", { ...world, uFlip: flip, uSigns: show(0, signs) });
            drawBoxes(glow);
            gl.disable(gl.BLEND); gl.depthMask(true);
        };

        // 1. the city upside down, for the wet street
        into(mirror); gl.clear(gl.DEPTH_BUFFER_BIT); city(-1); sky(); lights(-1);

        // 2. the city itself, then the street that mirrors it
        into(smooth); gl.clear(gl.DEPTH_BUFFER_BIT); city(1);
        use("street", { ...world, uMirror: show(0, mirror.picture), uScreen: [smooth.w, smooth.h] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        sky(); lights(1);
        gl.disable(gl.DEPTH_TEST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, smooth.buffer); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.buffer);
        gl.blitFramebuffer(0, 0, scene.w, scene.h, 0, 0, scene.w, scene.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);

        // 3. the bright parts bleed into the air around them
        const pixel = [1 / scene.w, 1 / scene.h];
        into(glowA); use("bright", { uPicture: show(0, scene.picture), uStep: pixel, uCut: deep ? .55 : .5 }); fill();
        blur(glowA, glowB, 1);
        into(hazeA); use("bright", { uPicture: show(0, glowA.picture), uStep: [1 / glowA.w, 1 / glowA.h], uCut: 0 }); fill();
        blur(hazeA, hazeB, 1); blur(hazeA, hazeB, 2);
        if (soft)
        {
            into(softA); use("bright", { uPicture: show(0, scene.picture), uStep: pixel, uCut: 0 }); fill();
            into(softB); use("soft", { uPicture: show(0, softA.picture), uShape: shape }); fill();
        }

        // 4. lens, rain and film
        into(null);
        use("final", { uPicture: show(0, scene.picture), uGlow: show(1, glowA.picture), uHaze: show(2, hazeA.picture), uSoft: show(3, softB.picture), uStore: soft, uTime: clock % 600, uRush: rush, uShape: shape }); fill();
    }

    // too slow for a while: draw fewer pixels. still too slow at the lowest step: use the flat city
    function watchSpeed(passed, limit)
    {
        if (settled || passed > 200) return; // over 200 means the tab was hidden or the page was busy
        slow += passed; counted++;
        if (counted < 40) return;
        const average = slow / counted, helped = average < before * .93;
        slow = counted = 0;

        if (average < limit) { before = Infinity; return; }
        if (average > 45 && limit < 45 && quality < .5) { stop(); return; }
        if (!helped && average < 45)
        {
            // fewer pixels changed nothing, so the screen is slow and not the drawing
            settled = true; quality = 1; resize();
            return;
        }
        before = average;
        if (quality > .45) { quality *= .75; resize(); }
    }

    function stop()
    {
        if (stopped) return;
        stopped = true;
        cancelAnimationFrame(frame);
        giveUp();
    }

    function loop(now)
    {
        if (!visible || stopped) return;
        frame = requestAnimationFrame(loop);
        const passed = now - last, behind = scrollY > innerHeight;
        if (passed < (behind ? 30 : 12)) return; // 60 pictures a second on top, and 30 are enough behind the shelves
        last = now;
        if (document.querySelector("dialog[open]")) return; // nobody looks at the city behind a dialog

        const step = Math.min(passed, 50) / 1000;
        clock += step;
        power = Math.min(1, power + step / 1.9);
        rush = Math.max(0, rush - step / 1.1);
        travel += step * (2.3 + rush * rush * 150);
        follow(Math.min(1, step * 5));
        lean.x += (lean.toX - lean.x) * Math.min(1, step * 3);
        lean.y += (lean.toY - lean.y) * Math.min(1, step * 3);

        flash = Math.max(0, flash - step * 3.2);
        if (clock > nextFlash) { flash = .5 + Math.random() * .6; nextFlash = clock + (Math.random() < .35 ? .16 : 7 + Math.random() * 11); }

        paint();
        if (clock > 1.5) watchSpeed(passed, behind ? 52 : 26);
    }

    // scrolling walks you down the street
    function follow(part)
    {
        inside += (Math.min(1, scrollY / (innerHeight * .85)) - inside) * part;
        walked += (scrollY * .016 - walked) * part;
    }

    function restart() { cancelAnimationFrame(frame); last = performance.now(); frame = requestAnimationFrame(loop); }

    function open()
    {
        if (stopped) return;
        // wait without freezing the page while the graphics card prepares its programs
        const all = Object.values(programs);
        if (quick && !all.every(({ program }) => gl.getProgramParameter(program, quick.COMPLETION_STATUS_KHR))) { setTimeout(open, 30); return; }
        if (!all.every(({ program }) => gl.getProgramParameter(program, gl.LINK_STATUS)))
        {
            all.forEach(({ program }) => gl.getAttachedShaders(program).forEach(shader => { const text = gl.getShaderInfoLog(shader); if (text) console.warn(text); }));
            stop();
            return;
        }

        const plan = planCity();
        solid = boxes(plan.solid); places = plan.places; glow = boxes(plan.glow);

        signs = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, signs);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([10, 6, 24, 255]));
        document.fonts.load(`800 100px "Saira Extra Condensed"`).catch(() => {}).then(() =>
        {
            if (stopped) return;
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, signs);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, drawSigns());
            gl.generateMipmap(gl.TEXTURE_2D);
            const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
            if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
            if (still) paint();
        });

        ready = true;
        if (still) { power = 1; clock = 4; addEventListener("scroll", () => { follow(1); paint(); }, { passive: true }); }
        resize();
        canvas.classList.add("on");
        if (!still) restart();
    }

    canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); stop(); });
    addEventListener("resize", resize);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible && ready && !still) restart(); }).observe(canvas);

    if (!still)
    {
        addEventListener("pointermove", event =>
        {
            if (event.pointerType !== "mouse") return;
            lean.toX = event.clientX / innerWidth * 2 - 1;
            lean.toY = event.clientY / innerHeight * 2 - 1;
        }, { passive: true });

        // going to the store hits the gas
        document.addEventListener("click", event => { if (event.target.closest(".hero a, .sign, .logo")) rush = 1; });
    }

    open();
    return resize;
}

// opens the best city this computer can draw, right after the page is on screen
function openCity(canvas)
{
    let rebuild = null;
    const flat = () =>
    {
        // a canvas that tried 3D can't draw the flat city, so it gets a fresh one
        const fresh = canvas.cloneNode();
        fresh.classList.add("on");
        document.documentElement.classList.add("flat-city");
        canvas.replaceWith(fresh);
        rebuild = startCity(fresh);
    };

    requestAnimationFrame(() => setTimeout(() =>
    {
        const resize = startCity3d(canvas, flat);
        if (resize) rebuild ??= resize;
        else flat();
    }));
    return () => rebuild?.();
}
