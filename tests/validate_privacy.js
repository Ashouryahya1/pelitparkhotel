// Synthetic DOM only. Tag insertions are recorded, never fetched.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const prefs = read("assets/js/privacy.js");
const events = read("assets/js/booking-events.js");
const frame = read("assets/measurement/booking-confirmed.html").match(/<script>([\s\S]+?)<\/script>/)[1];
const key = "pp.privacy.2", slot = "pp.ym.paid.1";
const engine = "https://pelit-park.rezervasyonal.com";
class Node {
  constructor(tag) { this.tag = tag; this.children = []; this.listeners = {}; }
  append(...items) { this.children.push(...items); }
  appendChild(item) { this.append(item); }
  addEventListener(type, fn) { (this.listeners[type] ||= new Set()).add(fn); }
  removeEventListener(type, fn) { this.listeners[type]?.delete(fn); }
  dispatchEvent(event) { this.listeners[event.type]?.forEach(fn => fn(event)); }
  setAttribute(key, value) { this[key] = value; }
  click() { this.dispatchEvent({type:"click"}); }
  focus() {}
}
function storage(raw = {}) {
  return {
    getItem(k) { return raw[k] || null; },
    setItem(k,v) { raw[k] = v; },
    removeItem(k) { delete raw[k]; }
  };
}
function site(lang, initial, framed = false, restricted = false) {
  const window = new Node(), document = new Node(), nodes = [], head = new Node(), body = new Node();
  const parent = {postMessage() {}};
  const location = new URL("https://pelitparkhotel.com/" + lang + "/?yclid=123456789&private=hidden");
  let reloads = 0;
  location.reload = () => reloads++;
  const localStorage = storage({[key]:initial,"pp.metrica.1":JSON.stringify({allow:true,booking:true,until:Date.now()+999999})});
  if (restricted) localStorage.getItem = localStorage.setItem = () => {throw Error("blocked");};
  const sessionStorage = storage();
  window.location = location;
  Object.assign(document, {
    readyState:"complete", head, body, documentElement:{lang},
    currentScript:{hasAttribute:k => framed ? k==="data-read-only" : k==="data-pp-linker"},
    createElement(tag) { const item = new Node(tag); nodes.push(item); return item; },
    querySelector:() => null, querySelectorAll:() => []
  });
  const context = vm.createContext({URL, Event, window, location, document, parent, localStorage, sessionStorage,
    setTimeout:()=>1, clearTimeout:()=>{}});
  vm.runInContext(prefs, context);
  vm.runInContext(framed ? frame : events, context);
  const byId = id => nodes.find(n => n.id===id);
  const panel = byId("pp-privacy");
  const [yes, no, edit, save] = nodes.find(n=>n.className==="pp-privacy-actions")?.children || [];
  const [analytics, ads] = nodes.filter(n=>n.tag==="input");
  function click() {
    const a = {href:engine+"/?Adult=2",getAttribute:()=>null,relList:{add(){},remove(){}}};
    document.dispatchEvent({type:"click",isTrusted:true,target:{closest:()=>a}});
    return a.href;
  }
  function confirm(origin = engine) {
    window.dispatchEvent({type:"message",origin,source:parent,data:{
      kind:"pp:confirmed",click:"123456789",amount:123,currency:"TRY"
    }});
  }
  return {window, panel, yes, no, save, edit, analytics, ads, click, confirm, localStorage, sessionStorage,
    close:nodes.find(n=>n.className==="pp-privacy-close"), settings:byId("pp-privacy-settings"),
    reloads:()=>reloads, scripts:()=>head.children.map(s=>s.src),
    hits:()=>[window.ym?.a?.filter(a=>a[1]==="reachGoal").length||0,
      window.dataLayer?.filter(a=>a[0]==="event").length||0]};
}
const labels = new Set();
for (const lang of ["tr","ar","en","az","fa","ka","de","ru"]) {
  for (const analytics of [false,true]) for (const ads of [false,true]) {
    const ctx = site(lang);
    labels.add(ctx.settings.textContent);
    assert.equal(ctx.panel.hidden,false);
    assert.equal(ctx.panel.dir, ["fa","ar"].includes(lang)?"rtl":"ltr");
    ctx.click();
    assert.deepEqual(ctx.scripts(),[]);
    assert.deepEqual(ctx.hits(),[0,0]);
    assert.equal(ctx.window.dataLayer,undefined);
    ctx.edit.click();
    assert(!ctx.analytics.checked && !ctx.ads.checked);
    ctx.analytics.checked=analytics;
    ctx.ads.checked=ads;
    ctx.click();
    assert.deepEqual(ctx.scripts(),[]);
    assert.equal(ctx.localStorage.getItem(key),null);
    ctx.save.click();
    assert(ctx.panel.hidden);
    assert.equal(ctx.scripts().length,Number(analytics)+Number(ads));
    assert.equal(ctx.scripts().some(s=>s.includes("mc.yandex.ru")),analytics);
    assert.equal(ctx.scripts().some(s=>s.includes("googletagmanager.com")),ads);
    assert.equal(ctx.click().includes("yclid="),analytics&&ads);
    assert.equal(Boolean(ctx.sessionStorage.getItem(slot)),analytics&&ads);
    assert.deepEqual(ctx.hits(),[Number(analytics),Number(ads)]);
    if (analytics) {
      const url=ctx.window.ym.a[0][2].url;
      assert(!url.includes("private"));
      assert.equal(url.includes("yclid="),ads);
    }
    const saved = ctx.localStorage.getItem(key);
    const returned = site(lang,saved);
    assert(returned.panel.hidden);
    assert.deepEqual(returned.scripts(),ctx.scripts());
    const bridge=site(lang,saved,true);
    bridge.confirm("https://example.invalid");
    assert.deepEqual(bridge.scripts(),[]);
    bridge.confirm();
    bridge.confirm();
    assert.equal(bridge.scripts().length,Number(analytics&&ads));
    ctx.settings.click();
    assert.equal(ctx.analytics.checked,analytics);
    assert.equal(ctx.ads.checked,ads);
    ctx.no.click();
    const before=ctx.hits();
    assert(!ctx.click().includes("yclid="));
    assert.deepEqual(ctx.hits(),before);
    assert.equal(ctx.sessionStorage.getItem(slot),null);
    assert.equal(ctx.reloads(),Number(analytics||ads));
    assert.deepEqual(site(lang,ctx.localStorage.getItem(key)).scripts(),[]);
  }
  const ctx=site(lang);
  ctx.close.click();
  assert.equal(ctx.localStorage.getItem(key),null);
  ctx.settings.click();
  ctx.yes.click();
  assert.equal(ctx.scripts().length,2);
  ctx.localStorage.removeItem(key);
  ctx.window.dispatchEvent({type:"storage",key});
  assert.equal(ctx.reloads(),1);
  assert.deepEqual(ctx.hits(),[0,0]);
}
assert.equal(labels.size,8);
for (const bad of ["{", "null", '{"ads":true}', JSON.stringify({ads:"true",analytics:true,until:Date.now()+3600}),
  JSON.stringify({ads:true,analytics:true,until:Date.now()-1})]) {
  const ctx=site("tr",bad);
  assert.deepEqual(ctx.scripts(),[]);
  assert(!ctx.panel.hidden);
}
const blocked=site("en",null,false,true);
blocked.no.click();
assert.deepEqual(blocked.scripts(),[]);
const isolated=site("tr",null,true,true);
isolated.confirm();
assert.deepEqual(isolated.scripts(),[]);
const info=read("rezervasyon-bilgileri.html");
assert(!/booking-events|googletagmanager|mc\.yandex/.test(info));
for(const size of [16,32,180,192]) {
  const url=info.match(new RegExp('sizes="'+size+'x'+size+'" href="/([^"]+)"'))[1];
  const png=fs.readFileSync(path.join(__dirname,"..",url));
  assert.equal(png.readUInt32BE(16),size);
  assert.equal(png.readUInt32BE(20),size);
}
console.log("Checked all 32 language/purpose combinations, opt-in, refusal, withdrawal, storage, confirmation iframe and four icon sizes without network.");
