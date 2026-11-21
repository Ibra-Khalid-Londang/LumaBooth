import type { Layout } from "./layouts";

export const vintageFrames = [
  { id: "velvet", label: "Velvet Star", description: "Beludru merah dan bintang tinta", motif: "star", ground: "#561d22", paper: "#f4dfb6", ink: "#392526" },
  { id: "night", label: "Peta Langit", description: "Rasi bintang di atas nila", motif: "sky", ground: "#18263e", paper: "#eee4cc", ink: "#26334b" },
  { id: "lace", label: "Renda Kopi", description: "Renda gading di atas polkadot", motif: "lace", ground: "#382922", paper: "#f5e8cd", ink: "#47332c" },
  { id: "heirloom", label: "Album Nenek", description: "Sulaman krem dan korduroi", motif: "doily", ground: "#55252d", paper: "#f3dfbc", ink: "#62363b" },
  { id: "vows", label: "Janji Taman", description: "Undangan hijau dengan pita emas", motif: "bow", ground: "#213d34", paper: "#ecdfb8", ink: "#294237" },
  { id: "letter", label: "Surat Janji", description: "Kertas anggur dan segel mawar", motif: "seal", ground: "#602c38", paper: "#f3e1c7", ink: "#703544" },
  { id: "lily", label: "Lili Malam", description: "Lili merah muda di atas arang", motif: "lily", ground: "#231e23", paper: "#efddc2", ink: "#492935" },
  { id: "herbarium", label: "Herbarium", description: "Daun pres dan kertas botani", motif: "leaf", ground: "#394c3e", paper: "#eee5c8", ink: "#344e40" },
  { id: "vinyl", label: "Sisi B", description: "Vinil hitam dan sampul bata", motif: "record", ground: "#873e3b", paper: "#efdfbd", ink: "#422d29" },
  { id: "post", label: "Pos Udara", description: "Amplop bergaris dan cap pos", motif: "mail", ground: "#dbc5a2", paper: "#fbefd7", ink: "#42382e" },
  { id: "archive", label: "Papan Arsip", description: "Kliping koran dan benang merah", motif: "pin", ground: "#bca785", paper: "#f4ead4", ink: "#41352b" },
  { id: "theatre", label: "Tiket Teater", description: "Tiket berlubang dan tinta marun", motif: "ticket", ground: "#62242c", paper: "#fae8cf", ink: "#702530" },
] as const;

type VintageFrame = (typeof vintageFrames)[number];
export type VintageId = VintageFrame["id"];
export type FrameTitle = { frameTitle?: string; showFrameTitle?: boolean };
export const titleLimit = 48;
export const findVintage = (id: string) => vintageFrames.find(frame => frame.id === id);

const star = '<path d="M0 -10 Q2 -2 9 0 Q2 2 0 10 Q-2 2 -9 0 Q-2 -2 0 -10Z"/>';
const bow = '<g fill="none" stroke="currentColor" stroke-width="2.5"><path d="M0 0C-50 -47 -50 20 0 0C50 -47 50 20 0 0M0 0Q-8 26 -31 39M0 0Q15 13 24 36"/></g>';
const lace = '<path d="M0 24Q12 -16 24 24Z" fill="currentColor"/><g fill="var(--hole)"><circle cx="12" cy="10" r="2"/><circle cx="8" cy="16" r="2"/><circle cx="16" cy="16" r="2"/></g>';
const record = '<circle r="85" fill="#211f22"/><g fill="none" stroke="#494246">' + [36,42,48,54,60,66,72,78].map(r => `<circle r="${r}"/>`).join("") + '</g><circle r="28" fill="#c25c55"/><path d="M-18 7H18" stroke="#6a322f"/><circle r="4" fill="#efdfbd"/>';
const lily = '<g>' + [8,70,130,187,250,308].map(a => `<g transform="rotate(${a})"><path d="M0 3Q-22 -8 -13 -32Q-5 -52 -11 -66Q15 -53 18 -34Q22 -14 0 3Z" fill="url(#petal)"/><path d="M0 0Q5 -30 -9 -58" fill="none" stroke="#9e4d5b" stroke-width="2"/></g>`).join("") + '<g stroke="#c99641" stroke-width="2"><path d="M0 1L-9 -20M0 0L13 -12M0 0L3 -24"/></g><g fill="#723829"><ellipse cx="-9" cy="-21" rx="4" ry="2"/><ellipse cx="13" cy="-13" rx="4" ry="2"/><ellipse cx="3" cy="-25" rx="4" ry="2"/></g></g>';
const leaf = '<path d="M0 66Q-4 0 16 -61" fill="none" stroke="#c9caa1" stroke-width="3"/>' + [-40,-16,8,32].map((y,i) => `<g transform="translate(${9-i*3} ${y})"><path d="M0 9Q-23 3 -28 -18Q-6 -18 0 9M0 1Q5 -22 26 -25Q25 -7 0 1" fill="#b6c19b" stroke="#53694c"/></g>`).join("");
const stamp = '<g fill="none" stroke="#91584b" stroke-width="2"><circle r="28"/><circle r="22"/><path d="M-16 0H16M-12 6H12M24 -8q14 -7 28 0t28 0M25 0q14 -7 28 0t28 0M24 8q14 -7 28 0t28 0"/></g>';
const place = (art: string, x: number, y: number, scale = 1, angle = 0) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`;

function isSideDesign(frame: VintageFrame) {
  return ["lily", "leaf", "record", "pin", "lace"].includes(frame.motif);
}

export function framedLayout(layout: Layout, frame?: VintageFrame): Layout {
  if (!frame) return layout;
  const left = isSideDesign(frame) ? 135 : 44;
  return { ...layout, width: layout.width + left + 44, height: layout.height + 112,
    slots: layout.slots.map(slot => ({ ...slot, x: slot.x + left, y: slot.y + 94 })) };
}

function ornaments(f: VintageFrame, w: number, h: number) {
  const { motif, paper, ink } = f;
  const row = (art: string, y: number, step: number) => Array.from({length: Math.floor((w - 80) / step)}, (_,i) => place(art, 48 + i * step, y)).join("");
  const rail = (art: string, step: number, x: number, scale = 1) => Array.from({length: Math.ceil(h / step)}, (_,i) => place(art, x, 100 + i * step, scale, i % 2 ? -12 : 12)).join("");
  switch (motif) {
    case "star": return row(star, 77, 37) + row(star, h - 31, 37);
    case "sky": return row('<path d="M-20 9L0 -6L15 5L38 -4" fill="none" stroke="#ae9e84"/><circle cy="-6" r="3"/><circle cx="15" cy="5" r="2"/>', 75, 58) + place(star, 64, h - 47);
    case "lace": return `<rect x="20" width="90" height="${h}" fill="url(#net)"/>` + rail(bow, 93, 67, .7);
    case "doily": return row(lace, 72, 24) + row(lace, h - 26, 24);
    case "bow": return place(bow, 86, 73) + place(bow, w - 86, 73) + `<path d="M130 72H${w-130}" stroke="currentColor"/>`;
    case "seal": return place('<circle r="34" fill="#a04d56"/><circle r="27" stroke="#dda78f" fill="none"/><path d="M0 15C-5 4 -21 -3 -13 -12Q-6 -19 0 -9Q9 -22 16 -12Q23 -3 0 15" fill="#d89986"/>', w-81, 60) + place(bow, 85, h-51, .8);
    case "lily": {
      const base = h - 40;
      const reach = Math.min(750, h * .66);
      return `<g transform="translate(0 ${base})"><path d="M-9 38 Q101 -110 60 ${-reach*.55} T104 ${-reach}" fill="none" stroke="#899073" stroke-width="5"/>
        <path d="M43 -97Q-4 -112 6 -226Q49 -181 43 -97 M63 ${-reach*.53}q-45 -20 -47 -107q48 32 47 107 M44 -89Q70 -168 137 -201Q107 -126 44 -89" fill="#69785c"/>
        ${place(lily, 94, -reach*.93, .75, 32)}${place(lily, 36, -reach*.62, 1.18, -21)}${place(lily, 93, -reach*.28, 1.58, 12)}</g>`;
    }
    case "leaf": return rail(leaf, 143, 74, 1.07);
    case "record": {
      const y = h * .56;
      return place('<rect x="-72" y="-112" width="230" height="225" fill="#d5b689"/><path d="M-58 -89H136M-58 -78H95" stroke="#82694d" stroke-width="3"/>', 73, y-100, 1, -12)
        + place(record, 84, y, 2.17, -10)
        + place('<path d="M-63 -21H62V21H-63Z" fill="#f1dfba"/><text text-anchor="middle" y="8" font-family="monospace" font-size="22" fill="#492e2d">33 RPM</text>', 73, y+171, 1, -9);
    }
    case "mail": return `<rect width="${w}" height="16" fill="url(#airmail)"/><rect y="${h-16}" width="${w}" height="16" fill="url(#airmail)"/>` + place(stamp, w-130, 61, 1,-8);
    case "pin": return `<rect x="17" y="20" width="115" height="${h-40}" fill="url(#news)"/><path d="M95 52L37 ${h*.37}L108 ${h*.63}L49 ${h-65}" stroke="#9c3435" fill="none" stroke-width="4"/>` + [[95,52],[37,h*.37],[108,h*.63],[49,h-65]].map(([x,y]) => place('<circle cy="2" r="9" fill="#57342a"/><circle r="8" fill="#a03d37"/><circle cx="-2" cy="-3" r="2" fill="#e4a082"/>',x,y)).join("");
    case "ticket": return `<rect x="22" y="18" width="${w-44}" height="${h-36}" rx="20" fill="${paper}" stroke="${ink}" stroke-width="5"/><path d="M38 91H${w-38}M38 ${h-79}H${w-38}" stroke="${ink}" stroke-width="2" stroke-dasharray="7 5"/>
      <g transform="translate(${w-217} 27)" font-family="Georgia,serif"><rect width="165" height="54" fill="none" stroke="${ink}"/><path d="M82 0V54" stroke="${ink}"/><g text-anchor="middle"><text x="41" y="16" font-size="13">BARIS</text><text x="123" y="16" font-size="13">KURSI</text><text x="41" y="45" font-size="29">B</text><text x="123" y="45" font-size="29">02</text></g></g>`
      + Array.from({length: Math.ceil(h/55)}, (_,i) => `<g fill="${f.ground}"><circle cx="22" cy="${40+i*55}" r="9"/><circle cx="${w-22}" cy="${40+i*55}" r="9"/></g>`).join("");
  }
}

// Both the picker and the JPEG compositor use this self-contained print artwork.
export function artworkUrl(frame: VintageFrame, sheet: Layout, options: FrameTitle = {}, scale = 1) {
  const { width: w, height: h } = sheet;
  const { ground, paper, ink, motif } = frame;
  const color = ["ticket","pin","mail"].includes(motif) ? ink : paper;
  const texture = motif === "lace" ? "dots" : ["star","doily","record"].includes(motif) ? "cord" : "grain";
  const mounts = sheet.slots.map(({x,y,width,height}) => `<rect x="${x-8}" y="${y-8}" width="${width+16}" height="${height+16}" fill="${paper}" stroke="${ink}"/><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#71665c"/>`).join("");
  const middle = w/2 + (isSideDesign(frame) ? 44 : 0);
  const title = (options.frameTitle?.trim() || frame.label).slice(0, titleLimit);
  // Keep only XML-valid characters, including complete surrogate pairs.
  const escaped = Array.from(title).filter(c => {
    const n = c.codePointAt(0)!;
    return n >= 32 && (n <= 0xd7ff || (n >= 0xe000 && n <= 0xfffd) || n >= 0x10000);
  }).join("").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const titleWidth = motif === "ticket" ? w - 300 : w - 375;
  const titleCenter = motif === "ticket" ? (w - 165) / 2 : middle;
  let titleFont = 39;
  if (options.frameTitle?.trim()) {
    const metrics = document.createElement("canvas").getContext("2d");
    if (metrics) {
      metrics.font = "italic 39px Georgia, serif";
      titleFont *= Math.min(1, titleWidth / Math.max(1, metrics.measureText(title).width));
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w*scale}" height="${h*scale}" viewBox="0 0 ${w} ${h}" color="${color}" fill="${color}" style="--hole:${ground}">
    <defs>
      <linearGradient id="petal"><stop stop-color="#894051"/><stop offset=".42" stop-color="#f3c7af"/><stop offset=".62" stop-color="#de9894"/><stop offset="1" stop-color="#a23d54"/></linearGradient>
      <pattern id="cord" width="7" height="5" patternUnits="userSpaceOnUse"><path d="M1 0V5" stroke="#150e12" opacity=".38" stroke-width="2"/><path d="M4 0V4" stroke="#fff0cf" opacity=".13"/></pattern>
      <pattern id="dots" width="38" height="46" patternUnits="userSpaceOnUse"><g fill="${paper}"><circle cx="8" cy="10" r="3"/><circle cx="29" cy="33" r="3.6"/></g></pattern>
      <pattern id="net" width="14" height="21" patternUnits="userSpaceOnUse"><path d="M0 0L14 21M14 0L0 21" stroke="${paper}" fill="none"/></pattern>
      <pattern id="airmail" width="66" height="16" patternUnits="userSpaceOnUse"><path d="M0 16L16 0H31L15 16Z" fill="#9a4946"/><path d="M32 16L48 0H63L47 16Z" fill="#43576b"/></pattern>
      <pattern id="news" width="55" height="41" patternUnits="userSpaceOnUse"><rect width="55" height="41" fill="#e6d6ba"/><path d="M3 5H49M3 11H46M3 17H50M3 23H34M3 32H48M3 38H45" stroke="#8b7762" stroke-width="2"/></pattern>
      <pattern id="grain" width="19" height="23" patternUnits="userSpaceOnUse"><path d="M2 4h2M13 18h1M8 12h2" stroke="${paper}" opacity=".14"/></pattern>
    </defs><rect width="${w}" height="${h}" fill="${ground}"/><rect width="${w}" height="${h}" fill="url(#${texture})"/>
    ${ornaments(frame,w,h)}${mounts}
    ${motif === "lace" ? `<rect x="${middle-103}" y="${h-70}" width="206" height="38" fill="${ground}"/>` : ""}
    ${options.showFrameTitle === false ? "" : `${motif === "lace" ? `<rect x="${middle-titleWidth/2-10}" y="15" width="${titleWidth+20}" height="60" rx="28" fill="${ground}" stroke="${paper}"/>` : ""}
      <text x="${titleCenter}" y="58" text-anchor="middle" font-family="Georgia,serif" font-size="${titleFont}" font-style="italic">${escaped}</text>`}
    <text x="${middle}" y="${h-43}" text-anchor="middle" font-family="Georgia,serif" font-size="19" letter-spacing="4">LUMA BOOTH</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
