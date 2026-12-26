import type { Collage } from "./layouts";

const repeat = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join("");
const glint = '<path d="M0 -30Q3 -3 24 0Q3 3 0 30Q-3 3 -24 0Q-3 -3 0 -30" fill="currentColor"/>';
const definitions = `
  <pattern id="print" width="83" height="63" patternUnits="userSpaceOnUse">
    <path d="M3 4H75M3 10H77M3 16H70M3 22H77M3 28H39M3 39H76M3 45H67M3 51H78M3 57H61" stroke="#493e32" stroke-width="2.5" opacity=".56"/>
  </pattern>
  <pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.6" fill="#251d31" opacity=".38"/></pattern>
  <pattern id="check" width="72" height="72" patternUnits="userSpaceOnUse"><rect width="72" height="72" fill="#ffe7d7"/><path d="M18 0V72M0 18H72" stroke="#be3343" stroke-width="36" opacity=".52"/></pattern>
  <linearGradient id="chrome" x2=".22" y2="1"><stop stop-color="#686667"/><stop offset=".13" stop-color="#fff7df"/><stop offset=".32" stop-color="#abada6"/><stop offset=".65" stop-color="#eee6cf"/><stop offset="1" stop-color="#797b78"/></linearGradient>
  <pattern id="spots" width="160" height="145" patternUnits="userSpaceOnUse">
    <rect width="160" height="145" fill="#d9aa74"/>
    <g fill="#9c5b39" stroke="#371f20" stroke-width="12" stroke-linecap="round">
      <path d="M19 38Q28 3 60 20T50 64Q25 65 21 53" stroke-dasharray="42 14 20 8"/>
      <path d="M87 105Q72 81 107 72T141 98Q128 128 98 116" stroke-dasharray="25 12 47 6"/>
      <path d="M110 28q-3 -17 18 -14t6 24l-19 -2" stroke-dasharray="19 10"/>
    </g><path d="M18 106q21 -30 29 -8t-29 8M57 142q-19 -23 7 -20t-7 20M146 49q11 -16 13 2t-13 -2" fill="#381f21"/>
  </pattern>`;

function camera(x: number, color: string) {
  return `<g transform="translate(${x} 0)">
    <rect x="48" y="109" width="640" height="343" rx="38" fill="#201c21" opacity=".35"/>
    <rect x="508" y="78" width="94" height="42" rx="12" fill="url(#chrome)" stroke="#322b28" stroke-width="4"/>
    <rect x="46" y="94" width="640" height="344" rx="37" fill="url(#chrome)" stroke="#28242a" stroke-width="5"/>
    <rect x="53" y="139" width="626" height="284" rx="24" fill="${color}"/>
    <rect x="74" y="153" width="350" height="269" rx="14" fill="#171b20" stroke="#a7a398" stroke-width="4"/>
    <g transform="translate(551 291)" stroke="#25262a" stroke-width="4">
      <circle r="83" fill="url(#chrome)"/><circle r="69" fill="#37383a"/>
      ${repeat(32, i => `<path transform="rotate(${i*11.25})" d="M0 -65v8" stroke="#c8c2b7" stroke-width="2"/>`)}
      <circle r="46" fill="url(#chrome)"/><circle r="32" fill="#232427"/>
      <text y="7" font-family="Arial" text-anchor="middle" font-size="19" fill="#fff6da" stroke="none">OK</text>
    </g>
    <circle cx="476" cy="176" r="16" fill="#e95847" stroke="#f4d8c1" stroke-width="4"/>
    ${repeat(6,i => `<path d="M${549+i*13} 165v21" stroke="#191c21" stroke-width="6" stroke-linecap="round"/>`)}
    <text x="550" y="406" fill="#fff4ce" font-family="monospace" font-size="18" text-anchor="middle" letter-spacing="4">LUMA 35</text>
    <g transform="translate(51 113)" color="#fff7cf">${glint}</g></g>`;
}

function coast() {
  return `<rect width="736" height="1308" fill="#e8f0e7"/>
    <circle cx="100" cy="263" r="145" fill="#f2b36c"/>
    <path d="M0 329Q216 209 450 437T736 437V1308H0Z" fill="#8fbcc8"/>
    ${repeat(18,i => `<path d="M-30 ${390+i*49}q131 -146 342 -2t456 -10" stroke="#eaf3ef" stroke-width="${i%3===0?6:2}" fill="none"/>`)}
    <path d="M0 1132Q213 1196 411 1019T736 849V1308H0Z" fill="#244d74"/>
    ${repeat(9,i => `<path d="M0 ${1164+i*21}Q198 ${1227+i*21} 429 ${1045+i*21}T770 ${882+i*21}" fill="none" stroke="#a7cfdb" stroke-width="3"/>`)}
    <g transform="translate(576 827) rotate(20)" fill="#fff4dc" stroke="#2e5770" stroke-width="3">
      ${repeat(11,i => `<ellipse rx="19" ry="79" cy="-60" transform="rotate(${i*13-65})"/>`)}
      <path d="M-36 5Q0 -22 36 5L18 23H-18Z"/></g>
    <g transform="translate(144 426) rotate(-16)" fill="#285173" stroke="#f0f4e1" stroke-width="4">
      ${repeat(5,i => `<path transform="rotate(${72*i})" d="M-25 0Q-6 -128 6 -103L25 0"/>`)}
      <circle r="24" fill="#f4c181"/></g>`;
}

function disco() {
  return `<rect width="736" height="1308" fill="#192c4c"/>
    <path d="M425 0H736V1308H0V1116L512 992Z" fill="url(#check)"/>
    <g transform="translate(172 243) rotate(-18)">
      <circle r="141" fill="url(#chrome)" stroke="#fff6df" stroke-width="9"/>
      ${repeat(7,i => `<g fill="none" stroke="#414d6b" stroke-width="2"><ellipse rx="${16+i*19}" ry="140"/><ellipse ry="${16+i*19}" rx="140"/></g>`)}
      <g color="white" transform="translate(-82 -88) scale(2)">${glint}</g>
    </g>
    <rect x="28" y="511" width="280" height="449" rx="36" fill="#b6273d" stroke="#ffdfbc" stroke-width="7"/>
    <path d="M54 826H278" stroke="#ffe4cc" stroke-width="4"/><circle cx="131" cy="826" r="9" fill="#fff6e3"/>
    <path d="M149 864L149 918L196 891Z M85 873V909L56 891Z M249 873V909L278 891Z" fill="#fff6e3"/>
    <rect x="369" y="317" width="315" height="911" fill="#ffeed8" transform="rotate(-.4 526 772)"/>
    <g fill="#bc2439" stroke="#fee5ca" stroke-width="6"><path d="M105 1137Q101 1056 225 1012Q202 1084 249 1157" fill="none"/><circle cx="100" cy="1158" r="56"/><circle cx="257" cy="1170" r="62"/></g>
    <path d="M214 1016Q134 936 107 1013Q166 1046 214 1016" fill="#95ae78"/>
    <g color="#ffe1a2" transform="translate(300 437) scale(1.8)">${glint}</g>`;
}

function background(layout: Collage) {
  switch (layout.id) {
    case "coast": return coast();
    case "disco": return disco();
    case "camera": return '<rect width="736" height="516" fill="#e7d6b7"/>' + camera(0, "#395758");
    case "twin": return '<rect width="1472" height="516" fill="#d8c2a4"/>' + camera(0, "#933c37") + camera(736, "#284658");
    case "leopard": return `<rect width="736" height="1272" fill="#482324"/>
      <path d="M0 0H582L541 1272H0Z" fill="url(#spots)"/>
      <g transform="translate(635 969)" stroke="#edc7a2" stroke-width="3">
        ${repeat(13,i => `<path transform="rotate(${i*360/13})" d="M0 0Q-90 -136 -8 -171Q48 -190 0 0" fill="${i%2?"#a33d44":"#782633"}"/>`)}
        <circle r="34" fill="#d89e61"/></g>
      <g transform="translate(641 315)" color="#f9d8ae">${glint}</g>
      <path d="M0 1144L736 1090V1272H0Z" fill="#482324"/>`;
    case "comic": return `<rect width="736" height="1308" fill="#edb642"/>
      <g transform="translate(368 553)" fill="#d95139">${repeat(24,i => `<path transform="rotate(${i*15})" d="M0 0L-65 -980H65Z"/>`)}</g>
      <rect width="736" height="1308" fill="url(#dots)"/>
      <path d="M-10 1027L760 868V1320H-10Z" fill="#202443" stroke="#171625" stroke-width="15"/>
      ${repeat(12,i=>`<path d="M${i*69} 1308v-${80+(i*53)%165}h61V1308" fill="#111427"/>`)}
      <path d="M59 77H674V207H306L210 249L229 207H59Z" fill="#fff1cb" stroke="#221b2d" stroke-width="10"/>
      <path d="M395 869L335 1005H415L326 1164L512 955H430L507 869Z" fill="#ffde70" stroke="#191529" stroke-width="9"/>`;
    case "clippings": return `<rect width="1872" height="922" fill="#354e49"/><rect width="1872" height="922" fill="url(#dots)"/>
      <path d="M0 812Q489 768 957 840T1872 782" fill="none" stroke="#de8063" stroke-width="8"/>`;
    default: return `<rect width="736" height="770" fill="#f1e5cb"/><rect y="95" width="736" height="620" fill="url(#print)"/>
      <path d="M14 17H722M14 83H722M14 91H722M14 726H722" stroke="#372f29" stroke-width="3"/>
      <text x="368" y="753" font-family="Georgia" font-size="18" letter-spacing="6" fill="#392c28" text-anchor="middle">LUMA BOOTH</text>`;
  }
}

function mounts(layout: Collage) {
  return layout.slots.map(({x,y,width,height,angle=0}) => {
    const transform = `translate(${x} ${y}) rotate(${angle} ${width/2} ${height/2})`;
    if (layout.id === "clippings") return `<g transform="${transform}">
      <rect x="-44" y="-56" width="588" height="658" fill="#ebe0c6"/>
      <rect x="-41" y="-51" width="582" height="650" fill="url(#print)"/>
      <rect x="-9" y="-9" width="518" height="542" fill="#fff6df"/>
      <path d="M148 -80L331 -69L324 -21L139 -32Z" fill="#dfbd87" opacity=".87"/>
      <circle cx="252" cy="-40" r="15" fill="#a83230"/></g>`;
    if (layout.id === "coast") return `<g transform="${transform}">
      <rect x="-10" y="-5" width="${width+36}" height="${height+87}" fill="#143d56" opacity=".23"/>
      <rect x="-18" y="-18" width="${width+36}" height="${height+87}" fill="#fff9ec"/>
      <path d="M83 -48H231L225 -6H76Z" fill="#e3be91" opacity=".84"/></g>`;
    if (layout.asset === "camera" || layout.id === "disco") return "";
    const border = layout.id === "comic" ? 15 : 4;
    return `<rect x="${x-9}" y="${y-9}" width="${width+18}" height="${height+18}" fill="#fff2db" stroke="#2d2022" stroke-width="${border}"/>`;
  }).join("");
}

export function collageUrl(layout: Collage, scale: number) {
  const { width, height } = layout;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width*scale}" height="${height*scale}" viewBox="0 0 ${width} ${height}">
    <defs>${definitions}</defs>${background(layout)}${mounts(layout)}</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

export function drawCollageTitle(ctx: CanvasRenderingContext2D, layout: Collage, title: string) {
  const { id, width } = layout;
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = ["clippings","leopard"].includes(id) ? "#fff2db" : "#292536";
  let y = 68;
  if (id === "comic") y = 165;
  if (id === "leopard") y = 1214;
  if (id === "disco") {
    ctx.fillStyle = "#ffeed8";
    ctx.fillRect(340, 102, 361, 104);
    ctx.fillStyle = "#91283c";
    y = 169;
  }
  ctx.font = id === "comic" ? "italic 900 64px Arial" : "italic bold 49px Georgia, serif";
  ctx.fillText(title, id === "disco" ? 520 : width / 2, y, id === "disco" ? 332 : width - 180);
  ctx.restore();
}
