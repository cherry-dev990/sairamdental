const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

async function main() {
const root = process.cwd();
const profile = path.join(root, ".browser-check-profile");
const desktopShot = path.join(root, ".preview-desktop.png");
const mobileShot = path.join(root, ".preview-mobile.png");
const browser = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--disable-background-networking", "--remote-debugging-port=9223",
  `--user-data-dir=${profile}`, "--window-size=1440,1000",
  `file:///${root.replace(/\\/g, "/")}/index.html`,
], { stdio: "ignore", windowsHide: true });

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let socket;
try {
  let target;
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      const targets = await (await fetch("http://127.0.0.1:9223/json")).json();
      target = targets.find((item) => item.type === "page");
      if (target) break;
    } catch {}
    await pause(200);
  }
  if (!target) throw new Error("Chrome did not expose a page target");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(message.error.message)) : resolve(message.result);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", {
      expression, awaitPromise: true, returnByValue: true,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  await send("Page.enable");
  await send("Runtime.enable");
  for (let attempt = 0; attempt < 80; attempt++) {
    if (await evaluate("document.readyState === 'complete'").catch(() => false)) break;
    await pause(100);
  }
  await evaluate("(async()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');await Promise.all([...document.images].map(i=>i.decode().catch(()=>null)));return true})()");
  await pause(250);
  const desktop = await evaluate(`(()=>{const ids=['reviews','location','contact'];const sections=ids.map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();return{id,top:r.top+scrollY,height:r.height,bottom:r.bottom+scrollY}});const imgs=[...document.images].map(i=>({src:new URL(i.currentSrc||i.src).pathname.split('/').pop(),loaded:i.complete&&i.naturalWidth>0,w:i.naturalWidth,h:i.naturalHeight}));return{viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,sections,images:imgs,serviceFilters:[...document.querySelectorAll('.service-card img')].map(i=>getComputedStyle(i).filter),serviceOverlays:[...document.querySelectorAll('.service-card')].map(c=>getComputedStyle(c,'::after').display),footerWidth:document.querySelector('footer').getBoundingClientRect().width}})()`);
  const desktopData = await send("Page.captureScreenshot", {
    format: "png", captureBeyondViewport: true, fromSurface: true,
    clip: { x: 0, y: Math.max(0, desktop.sections[0].top + desktop.sections[0].height - 250), width: 1440, height: 1750, scale: 1 },
  });
  fs.writeFileSync(desktopShot, Buffer.from(desktopData.data, "base64"));

  await send("Emulation.setDeviceMetricsOverride", {
    width: 390, height: 844, deviceScaleFactor: 1, mobile: true,
  });
  await pause(200);
  const mobile = await evaluate(`(()=>{const ids=['reviews','location','contact'];const sections=ids.map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();return{id,top:r.top+scrollY,height:r.height,bottom:r.bottom+scrollY}});return{viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,sections,images:[...document.images].filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src),footerWidth:document.querySelector('footer').getBoundingClientRect().width,contactColumns:getComputedStyle(document.querySelector('.contact')).gridTemplateColumns,footerColumns:getComputedStyle(document.querySelector('.footer-inner')).gridTemplateColumns}})()`);
  const mobileData = await send("Page.captureScreenshot", {
    format: "png", captureBeyondViewport: true, fromSurface: true,
    clip: { x: 0, y: Math.max(0, mobile.sections[0].top + mobile.sections[0].height - 180), width: 390, height: 1650, scale: 1 },
  });
  fs.writeFileSync(mobileShot, Buffer.from(mobileData.data, "base64"));
  console.log(JSON.stringify({ desktop, mobile, screenshots: [desktopShot, mobileShot] }, null, 2));
} finally {
  try { socket?.close(); } catch {}
  browser.kill();
}
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
