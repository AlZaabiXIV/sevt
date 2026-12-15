import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const { chromium } = await import(pathToFileURL(process.env.SEVT_ACTIVITY_PLAYWRIGHT));
const browser = await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",headless:true});
const page = await browser.newPage();
const origin = "http://localhost:8765";
const connector = "https://plex-fixture.invalid";
const errors=[];
page.on("pageerror", error => errors.push(error.message));
let hidden = [];
let failSeason = true;
let canManage = true;
const sampleMedia = [{Part:[{key:"/library/parts/1/file.mp4"}]}];
const movie = (id, title, section) => ({duration:120000,Media:sampleMedia,ratingKey:String(id), title, type:"movie", librarySectionID:section, addedAt:id, year:2024});
const show = {ratingKey:"10",type:"show",title:"Fixture Series",leafCount:10,theme:"/library/metadata/10/theme/123"};
const first = {ratingKey:"11",type:"season",title:"Season 1",index:1,leafCount:1};
const second = {ratingKey:"12",type:"season",title:"Season 2",index:2,leafCount:1};
const ep = (id,title) => ({ratingKey:String(id),type:"episode",title,index:1,duration:60000,Media:sampleMedia,grandparentTitle:show.title});
const episode1=ep(111,"Season One Episode");
const episode2={...ep(112,"Season Two Episode"), parentIndex:2, parentKey:"/library/metadata/12", grandparentKey:"/library/metadata/10", addedAt:20};
const sections = [
  {key:"1",type:"movie",title:"English Movies"},
  {key:"2",type:"movie",title:"Anime Movies"},
  {key:"3",type:"show",title:"Fixture TV"}
];
await page.addInitScript(({connector})=>{
  window.Hls = class {
    static Events = {MANIFEST_PARSED:"manifest",ERROR:"error"};
    static isSupported() { return true; }
    on(name,callback) { this[name] = callback; }
    attachMedia(video) {
      video.play = async () => video.dispatchEvent(new Event("playing"));
      video.pause = () => {};
    }
    loadSource() { this.manifest(); }
    destroy() {}
  };
  window.Audio = class extends EventTarget {
    async play() {}
    pause() {}
    removeAttribute() {}
  };
  const user={id:"11111111-1111-4111-8111-111111111111",email:"test@example.invalid"};
  localStorage.setItem("plexla.connector.dev",connector);
  localStorage.setItem("sb-hambdrilihbarknynxic-auth-token",JSON.stringify({ access_token:"fixture-token", expires_at:Math.floor(Date.now()/1000)+3600, user }));
  sessionStorage.setItem("plexla.session", JSON.stringify({uid:user.id,at:Date.now()}));
},{connector});
await page.route("**/*",async route=>{
  const url = new URL(route.request().url());
  const respond = (json,status=200) => route.fulfill({status,headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*"},json});
  if (route.request().method()==="OPTIONS") return respond({});
  if (url.port==="8766") {
    if (url.pathname.endsWith("sevt_plexla_set_library_visibility")) {
      const args = route.request().postDataJSON();
      hidden = args.p_hidden ? [args.p_section] : [];
    }
    if (url.pathname.includes("library_visibility")) return respond({hidden,can_manage:canManage});
    return respond(null);
  }
  if (url.origin===connector) {
    const p=url.pathname.replace(/^\/plex/,"");
    let data={};
    if (p==="/health") return respond({ok:true,upstream:"online"});
    if (p==="/trailer") return respond({status:"ok",kind:"plex-mp4",url:"/stream/trailer-fixture",title:"Fixture trailer"});
    if (p==="/stream/trailer-fixture") return route.fulfill({
      contentType:"video/mp4",
      body:await readFile(new URL("./avrc/fixtures/trailer.mp4",import.meta.url))
    });
    if (p==="/library/sections") data={Directory:sections};
    if (p==="/hubs/search") data={Hub:[{Metadata:[
      movie(21,"English Fixture",1), {...show,librarySectionID:3},
      movie(22,"Anime Fixture",2), movie(21,"English Fixture",1), episode1
    ]}]};
    if (p==="/library/sections/1/all") data={Metadata:[movie(21,"English Fixture",1)],totalSize:1};
    if (p==="/library/sections/2/all") data={Metadata:[movie(22,"Anime Fixture",2)],totalSize:1};
    if (p==="/library/sections/3/all") data={Metadata:url.searchParams.get("type")==="2"?[show]:[episode1,episode2],totalSize:url.searchParams.get("type")==="2"?1:2};
    if (p==="/library/metadata/21") data={Metadata:[movie(21,"English Fixture",1)]};
    if (p==="/library/metadata/22") data={Metadata:[movie(22,"Anime Fixture",2)]};
    if (p==="/library/metadata/10/theme/123") return route.fulfill({contentType:"audio/mpeg",body:"fixture audio"});
    if (p==="/library/metadata/10") data={Metadata:[show]};
    if (p==="/library/metadata/11") data={Metadata:[first]};
    if (p==="/library/metadata/12") data={Metadata:[second]};
    if (p==="/library/metadata/111") data={Metadata:[episode1]};
    if (p==="/library/metadata/112") data={Metadata:[episode2]};
    if (p==="/library/metadata/10/children") data={Metadata:[first],Directory:[first,second]};
    if (p==="/library/metadata/11/children") {
      if (failSeason) { failSeason=false; return respond({},503); }
      data={Video:[episode1,...Array.from({length:8},(_,i)=>({...ep(201+i,"Extra episode "+(i+2)),index:i+2}))]};
    }
    if (p==="/library/metadata/12/children") data={Metadata:[episode2],Video:[episode2]};
    if (p==="/hubs/search" && url.searchParams.get("limit")!=="20") data={Hub:[{Metadata:[show]}]};
    return respond({MediaContainer:data});
  }
  if (url.origin===origin) {
    const files = new Map([
      ["/apps/plexla.html", "text/html"], ["/src/sevt-version.js", "text/javascript"],
      ["/src/sevt-activity.js", "text/javascript"]
    ]);
    if (!files.has(url.pathname)) return route.fulfill({status:404,body:""});
    const body = await readFile(new URL("../website" + url.pathname, import.meta.url));
    return route.fulfill({contentType:files.get(url.pathname),body});
  }
  if (url.hostname.endsWith(".supabase.co")) return respond([]);
  return route.abort();
});
const visible = selector => page.locator(selector).first().waitFor({state:"visible",timeout:10000});
try {
  await page.goto(origin+"/apps/plexla.html",{waitUntil:"domcontentloaded"});
  await page.getByRole("button", {name:"English Movies",exact:true}).first().waitFor();
  const search = page.getByRole("combobox",{name:"Search",exact:true});
  await search.fill("f");
  const picks = page.getByRole("listbox",{name:"Search suggestions"});
  await picks.getByRole("option",{name:/Fixture Series/}).waitFor();
  assert.match(await picks.getByRole("option").first().textContent(),/Fixture Series/);
  assert.equal(await picks.getByRole("option").count(),3);
  await search.fill("fixt");
  await picks.getByRole("option",{name:/Fixture Series/}).waitFor();
  await search.fill("en");
  await picks.getByRole("option",{name:/English Fixture/}).waitFor();
  assert.equal(await picks.getByRole("option").count(),1);
  await search.press("ArrowDown");
  await search.press("Enter");
  await page.locator("#detailOverlay .mp-title").getByText("English Fixture",{exact:true}).waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#detailOverlay").waitFor({state:"hidden"});
  await search.fill("an");
  await page.getByRole("button", {name:"Search categories",exact:true}).click();
  await page.getByRole("group", {name:"Search categories"}).getByRole("button",{name:"Anime Movies",exact:true}).click();
  await picks.getByRole("option",{name:/Anime Fixture/}).waitFor();
  assert.equal(await picks.getByRole("option").count(),1);
  await page.getByRole("button",{name:"View more results",exact:true}).click();
  await page.locator("#searchBody .poster").filter({hasText:"Anime Fixture"}).waitFor();
  assert.equal(await page.locator("#searchBody .poster").count(),1);
  await page.getByRole("button",{name:"Search categories",exact:true}).click();
  await page.getByRole("button",{name:"All categories",exact:true}).click();
  await search.fill("");
  await page.getByRole("button",{name:"Home",exact:true}).click();

  await visible('.lib-item[data-key="2"]');
  assert.equal(await page.locator('[aria-current=page]').innerText(),"Home");
  await page.locator('.lib-item[data-key="2"]').click();
  assert.equal(await page.locator('[aria-current=page]').innerText(),"Anime Movies");
  assert.equal(await page.locator('[aria-current=page]').evaluate(el=>getComputedStyle(el).color),"rgb(245, 196, 81)");
  await page.locator('#libBody .poster[data-key="22"]').click({button:"right"});
  await page.locator('#ctxMenu [data-action="trailer"]').click();
  const trailer = page.locator("#cteBubble");
  const volume = page.locator("#cteVolume");
  await trailer.getByRole("button",{name:"Unmute trailer",exact:true}).waitFor();
  assert.equal(await volume.isVisible(),false);
  await trailer.getByRole("button",{name:"Unmute trailer",exact:true}).click();
  await volume.waitFor();
  assert.equal(await volume.inputValue(),"25");
  await volume.fill("38");
  assert.equal(await page.locator("#cteVideo").evaluate(video=>video.volume),.38);
  await trailer.getByRole("button",{name:"Mute trailer",exact:true}).click();
  assert.equal(await volume.isVisible(),false);
  await trailer.getByRole("button",{name:"Close trailer",exact:true}).click();
  await page.locator("#cteLayer").waitFor({state:"hidden"});
  for (const [key,title] of [["22","Anime Fixture"],["21","English Fixture"]]) {
    if (key === "21") await page.locator('.lib-item[data-key="1"]').click();
    await page.locator('#libBody .poster[data-key="'+key+'"]').click({button:"right"});
    await page.locator('#ctxMenu [data-action="pladd"]').click({timeout:10000});
    const picker = page.getByRole("dialog",{name:"Add to Playlist"});
    assert.equal(await picker.getByLabel("New playlist name").inputValue(),title);
    if (key === "21") {
      assert.equal(await picker.getByRole("button",{name:/Anime Fixture/}).count(),1);
      await picker.getByRole("button",{name:/Anime Fixture/}).click();
    } else await picker.getByRole("button",{name:"Create",exact:true}).click();
    await picker.waitFor({state:"detached"});
  }
  await page.locator('[data-nav="playlists"]').click();
  await page.getByText("Anime Fixture",{exact:true}).click();
  await page.locator("#content .poster").filter({hasText:"English Fixture"}).waitFor();
  await page.locator('#searchInput').fill(show.title);
  await page.locator('#searchInput').press("Enter");
  assert.equal(await page.locator('[aria-current=page]').count(),0);
  await page.getByText(show.title,{exact:true}).first().click();
  await visible('#seasonGrid .season-open');
  assert.equal(await page.locator('#seasonGrid .season-open').count(),2);
  await page.locator('#seasonGrid .season-open').first().click();
  await page.locator("#epList [data-inline-retry]").click();
  await visible('#epList .epi');
  assert.match(await page.locator('#epList').innerText(),/Season One Episode/);
  const columnCount = () => page.locator("#epList").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  await page.setViewportSize({width:1920,height:900});
  const wideColumns = await columnCount();
  await page.setViewportSize({width:1000,height:900});
  assert.ok(wideColumns >= 5);
  assert.ok(wideColumns > await columnCount());
  await page.getByRole("button",{name:"List",exact:true}).click();
  assert.equal(await page.getByRole("button",{name:"List",exact:true}).getAttribute("aria-pressed"),"true");
  await page.getByRole("button",{name:"Stop theme",exact:true}).click();
  await page.getByRole("button",{name:"Play theme",exact:true}).waitFor();

  await page.locator('#seasonSwitch').selectOption("12", { force: true });
  assert.equal(await page.getByRole("button",{name:"List",exact:true}).getAttribute("aria-pressed"),"true");
  await visible('#epList .epi');
  assert.equal(await page.locator('#epList .epi').count(),1);
  const episode = page.locator('#epList .epi');
  await episode.evaluate(card => {
    const finger = new Touch({identifier:1,target:card,clientX:32,clientY:32});
    card.dispatchEvent(new TouchEvent("touchstart",{bubbles:true,changedTouches:[finger],touches:[finger]}));
  });
  await page.clock.fastForward(5100);
  await visible('.sneak-video.visible');
  await episode.evaluate(card => {
    const finger = new Touch({identifier:1,target:card,clientX:300,clientY:330});
    card.dispatchEvent(new TouchEvent("touchmove",{bubbles:true,cancelable:true,touches:[finger]}));
  });
  assert.equal(await page.locator('.sneak-video.visible').count(),1);
  await page.clock.fastForward(6500);
  assert.equal(await page.locator('.sneak-video.visible').count(),1);
  await page.clock.fastForward(1600);
  assert.equal(await page.locator('.sneak-video.visible').count(),0);
  await episode.evaluate(card=>card.dispatchEvent(new TouchEvent("touchend",{bubbles:true})));
  await episode.evaluate(card=>card.dispatchEvent(new PointerEvent("pointerover",{bubbles:true,pointerType:"mouse"})));
  await page.clock.fastForward(1500);
  assert.equal(await page.locator('.sneak-video.visible').count(),0);
  await page.clock.fastForward(600);
  await visible('.sneak-video.visible');
  assert.ok(await page.locator('.sneak-video.visible').evaluate(video=>video.muted));
  await episode.evaluate(card=>card.dispatchEvent(new PointerEvent("pointerout",{bubbles:true,pointerType:"mouse"})));
  assert.equal(await page.locator('.sneak-video.visible').count(),0);

  await page.locator('#epList .epi').press("Enter");
  await page.locator("#detailOverlay .mp-title").getByText("Season Two Episode",{exact:true}).waitFor({timeout:10000});
  await page.keyboard.press("Escape");
  await page.locator('[data-nav=home]').click();
  await page.getByRole("button",{name:"Arrange Home"}).click();
  await page.getByText("Recently Added Movies libraries",{exact:true}).click();
  await page.locator('[data-recent-library="2"]').uncheck();
  const moviesRow=page.locator(".section").filter({has:page.getByRole("heading",{name:"Recently Added Movies",exact:true})});
  await moviesRow.getByText("English Fixture",{exact:true}).waitFor();
  assert.equal(await moviesRow.getByText("Anime Fixture",{exact:true}).count(),0);
  await page.locator('[data-arr-hide="b:movies"]').click();
  await moviesRow.waitFor({state:"detached"});
  await page.locator("#addLibRow").click();
  await page.locator("#arrAddLib").selectOption("2");
  await page.locator("#arrAddTitle").fill("Anime Showcase");
  await page.locator("#arrAddSave").click();
  const separateRow = page.locator(".section").filter({has:page.getByRole("heading",{name:"Anime Showcase",exact:true})});
  await separateRow.getByText("Anime Fixture",{exact:true}).waitFor({timeout:10000});
  const newRowOrder = () => page.locator("#arrangeList .arr-row").evaluateAll(rows => rows.findIndex(row => row.textContent.includes("Anime Showcase")));
  const before = await newRowOrder();
  await page.locator("#arrangeList .arr-row").filter({hasText:"Anime Showcase"}).getByRole("button",{name:"Move up"}).click();
  assert.equal(await newRowOrder(),before-1);
  await page.locator('.lib-more[data-key="1"]').click();
  await page.getByText("Hide from other users",{exact:true}).click();
  await page.locator('.lib-item[data-key="1"] .library-hidden-label').waitFor();
  canManage=false;
  await page.reload();
  await visible('.lib-item[data-key="2"]');
  assert.equal(await page.locator('.lib-item[data-key="1"]').count(),0);
  canManage=true;
  await page.reload();
  await visible('.lib-item[data-key="1"] .library-hidden-label');
  await page.locator('.lib-more[data-key="1"]').click();
  await page.getByText("Show to other users",{exact:true}).click();
  await page.locator('.lib-item[data-key="1"] .library-hidden-label').waitFor({state:"detached"});
  assert.deepEqual(hidden,[]);
  assert.deepEqual(errors,[]);
  console.log("PASS library and season navigation, home layout and visibility, timed silent previews, touch slide, Home exclusion, and playlist creation and reuse");
} finally {
  if (errors.length) console.error(errors);
  await browser.close();
}
