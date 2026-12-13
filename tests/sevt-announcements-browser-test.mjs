import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const { chromium } = await import(pathToFileURL(process.env.SEVT_ACTIVITY_PLAYWRIGHT));
const source = await readFile(new URL("../website/src/main.js", import.meta.url), "utf8");
const announcement = await readFile(new URL("../website/src/sevt-announcements.js", import.meta.url), "utf8");
const about = source.slice(source.indexOf("  function renderAboutSettings("),source.indexOf("  /* ---------- Themes ---------- */"));
const chat = source.slice(source.indexOf("  function siniDockBuild("),source.indexOf("  function siniDockSend("));
const profile = source.slice(source.indexOf("  function profileToday("),source.indexOf("  function renderEmblemsTab("));
const emojiData = JSON.parse(await readFile(new URL("../website/src/emoji-picker-data.json", import.meta.url), "utf8"));
const noticeCSS = await readFile(new URL("../website/src/sevt-announcements.css", import.meta.url), "utf8");
const browser = await chromium.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"});
try {
  const page = await browser.newPage({hasTouch:true});
  const errors = [];
  page.on("pageerror", error=>errors.push(error.message));
  let notice = [];
  await page.route("http://localhost:8765/**", route=> {
    if (route.request().url().includes("emoji-picker-data.json")) return route.fulfill({json:emojiData});
    if (route.request().url().includes("/rest/")) return route.fulfill({json:notice});
    return route.fulfill({contentType:"text/html",body:'<main id="settings"></main><button id="outside">Outside chat</button><div id="strip" class="sevt-notice" hidden><span class="sevt-notice-track"></span></div><dialog id="developerDialog"><form id="developerForm"><input id="developerToken"><p id="developerResult"></p><button type="button" id="developerCancel">Cancel</button><button id="developerActivate">Activate</button></form></dialog>'});
  });
  await page.goto("http://localhost:8765/");
  await page.clock.install();
  await page.addStyleTag({content:noticeCSS});
  await page.addScriptTag({content:announcement});
  await page.addScriptTag({content:`
    var $ = selector=>document.querySelector(selector);
    var currentUser={id:"developer"}, unlocked=false, published, announcements, managed=[];
    var activityUsage={getToken(){},refreshRole(){}};
    var SEVT_RELEASE={version:"1.5.0",notes:[]};
    var SevTNoop=()=>{};
    var toast=SevTNoop, siniName=()=>"May", esc=x=>x, siniConsumeResult=SevTNoop;
    var siniDockAppend=SevTNoop, siniDockSend=SevTNoop, sh=text=>"<h2>"+text+"</h2>";
    var SevTAccess={manager:true}, featureEnabled=true;
    window.SevtActivity={
      isLocalPreview:()=>false,
      hasDeveloperSession:()=>unlocked,
      async unlock(token){ unlocked=token==="fixture";return unlocked; },
      async lock(){ unlocked=false; },
      async request(name,args){
        if(name==="sevt_activity_access_status") return unlocked ? SevTAccess : null;
        if(name==="sevt_announcements_enabled") return featureEnabled;
        if(name==="sevt_announcements_toggle") return featureEnabled=args.p_enabled;
        if(name==="sevt_announcements_list") return managed;
        if(name==="sevt_announcements_color_save") {
          published=args;
          managed=[{id:1,title:args.p_title,message:args.p_message,audience:args.p_audience,direction:args.p_direction,
            starts_at:args.p_start,ends_at:args.p_end,presentation:args.p_presentation}];
        }
        if(name==="sevt_announcements_remove") {
          if(args.p_delete) managed=[];
          else managed[0].stopped_at=new Date().toISOString();
        }
      }
    };
    ${about}
    ${chat}
    renderAboutSettings($("#settings"));
    wireDeveloperDialog();
    siniDockBuild();
    var noticeUid="", claimed=new Set();
    function claim(id) { if (claimed.has(id)) return false; claimed.add(id); return true; }
    var noticeOptions={strip:$("#strip"),audience:"sevt",url:location.origin,publicKey:"mock",uid:()=>noticeUid,claim,canReload:()=>false};
    var noticeUi=window.SevtAnnouncements.start(noticeOptions);
  `});
  for (let i=0;i<7;i++) await page.locator("#sevtAboutVersion").click();
  assert.equal(await page.locator("#developerDialog").isVisible(),false);
  await page.locator("#sevtAboutVersion").click();
  await page.locator("#developerToken").fill("fixture");
  await page.locator("#developerActivate").click();
  await page.getByRole("heading",{name:"Developer Mode",exact:true}).waitFor();
  const announcementTab = page.getByRole("tab",{name:"Announcements"});
  const toggle = page.getByRole("checkbox",{name:"Enable announcements"});
  await toggle.uncheck();
  assert.equal(await announcementTab.isDisabled(),true);
  await toggle.check();
  await announcementTab.click();
  const titleEditor=page.getByRole("textbox",{name:"Name",exact:true});
  const bodyEditor=page.getByRole("textbox",{name:"Announcement",exact:true});
  async function highlight(editor,start,end) {
    await editor.focus();
    await editor.evaluate((el,[start,end])=>{
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
      const range=document.createRange();
      let node,offset=0,hasStart=false;
      while((node=walker.nextNode())) {
        if (!hasStart && start<=offset+node.length) { range.setStart(node,start-offset); hasStart=true; }
        if (end<=offset+node.length) { range.setEnd(node,end-offset); break; }
        offset+=node.length;
      }
      getSelection().removeAllRanges(); getSelection().addRange(range);
      document.dispatchEvent(new Event("selectionchange"));
    },[start,end]);
  }
  await titleEditor.fill("Fixture title ");
  await titleEditor.press("End");
  await page.getByRole("button",{name:"Add emoji to announcement name"}).click();
  await page.getByRole("searchbox",{name:"Search emoji"}).fill("smiling face with hearts");
  await page.getByRole("button",{name:"smiling face with hearts",exact:true}).click();
  assert.equal(await titleEditor.textContent(),"Fixture title 🥰");
  await page.getByRole("button",{name:"Add emoji to announcement message"}).click();
  await page.getByRole("searchbox",{name:"Search emoji"}).fill("United Arab Emirates");
  await page.getByRole("button",{name:"flag: United Arab Emirates",exact:true}).click();
  assert.equal(await bodyEditor.textContent(),"🇦🇪");
  await titleEditor.fill("Fixture title");

  await bodyEditor.fill("Enjoy 🥰 👩🏽‍💻 🇦🇪 1️⃣");
  await page.getByText("Overall announcement style",{exact:true}).click();
  await page.locator("[name=colorMode]").selectOption("rainbow");
  const rainbowWord = page.locator("#developerColorPreview .sevt-rainbow-word").first();
  assert.match(await rainbowWord.evaluate(el=>getComputedStyle(el).color), /^rgb\(/);
  assert.equal(await rainbowWord.evaluate(el=>getComputedStyle(el.parentElement).backgroundImage), "none");
  const emoji = page.locator("#developerColorPreview .sevt-emoji");
  assert.deepEqual(await emoji.allTextContents(),["🥰","👩🏽‍💻","🇦🇪","1️⃣"]);
  assert.equal(await emoji.first().evaluate(el=>getComputedStyle(el).display),"inline-block");
  assert.match(await emoji.first().evaluate(el=>getComputedStyle(el).fontFamily),/Segoe UI Emoji/);
  if (process.env.SEVT_EMOJI_TEST_IMAGE) {
    await page.locator("#developerColorPreview").evaluate(el=>{el.style.backgroundColor="#222"; el.style.padding="10px";});
    await page.locator("#developerColorPreview").screenshot({path:process.env.SEVT_EMOJI_TEST_IMAGE});
  }
  await bodyEditor.fill("Fixture announcement");
  assert.equal(await page.locator('[name=direction] option[value="ltr"]').textContent(),"English / right to left");
  assert.equal(await page.locator('[name=direction] option[value="rtl"]').textContent(),"Arabic / left to right");
  await page.locator("[name=direction]").selectOption("rtl");
  await page.locator("#developerFontSummary").click();
  await page.locator('#developerFontOptions [data-font="noto-naskh-arabic"]').click();
  await page.locator("[name=fontSize]").fill("34");
  await highlight(titleEditor,0,7);
  await titleEditor.press("Control+b");
  assert.equal(await titleEditor.locator("span").first().evaluate(el=>el.style.fontWeight),"700");
  await titleEditor.press("Control+b");
  assert.equal(await titleEditor.locator("span").first().evaluate(el=>el.style.fontWeight),"400");
  await titleEditor.press("Control+b");
  await highlight(bodyEditor,0,7);
  await bodyEditor.press("Control+i");
  await bodyEditor.press("Control+i");
  assert.equal(await bodyEditor.locator("span").first().evaluate(el=>el.style.fontStyle),"");
  await bodyEditor.press("Control+i");
  const size = page.getByRole("spinbutton",{name:"Selection font size"});
  await size.fill("42");
  assert.equal(await size.inputValue(),"42");
  assert.equal(await page.evaluate(()=>CSS.highlights.get("sevt-announcement-selection")?.values().next().value?.toString()),"Fixture");
  await size.press("ArrowUp");
  assert.equal(await size.inputValue(),"43");
  await size.press("ArrowUp");
  assert.equal(await size.inputValue(),"44");
  await size.press("Enter");
  assert.equal(await size.inputValue(),"44");
  assert.equal(await page.evaluate(()=>getSelection().toString()),"Fixture");
  await page.getByRole("button",{name:"Decrease selection font size"}).click();
  assert.equal(await size.inputValue(),"43");
  assert.equal(await page.evaluate(()=>getSelection().toString()),"Fixture");
  await highlight(bodyEditor,8,20);
  await bodyEditor.press("Control+u");
  await bodyEditor.press("Control+u");
  assert.equal(await bodyEditor.locator("span").filter({hasText:"announcement"}).evaluate(el=>el.style.textDecoration),"");
  await bodyEditor.press("Control+u");
  await page.locator("#developerSelectionFontSummary").click();
  await page.locator('#developerSelectionFontOptions [data-font="amiri"]').click();
  assert.match(await page.locator("#developerColorPreview > span:not(.sevt-rainbow-word):not(.sevt-emoji)").nth(1).evaluate(el=>el.style.fontFamily), /Amiri/);
  assert.equal(await titleEditor.locator("span").first().evaluate(el=>el.style.fontWeight),"700");
  const previewWords = await page.locator("#developerColorPreview > span:not(.sevt-rainbow-word):not(.sevt-emoji)").evaluateAll(spans=>
    spans.map(span=>[span.textContent,span.style.fontStyle,span.style.textDecoration,span.style.fontSize]));
  assert.deepEqual(previewWords,[["Fixture","italic","","43px"],["announcement","","underline",""]]);
  await page.locator("[name=start]").fill("2026-12-14T01:00");
  await page.locator("[name=end]").fill("2026-12-15T02:00");
  assert.equal(await page.locator("#developerDuration").textContent(),"1d 1h 0m");
  await page.locator("[name=end]").press("Enter");
  assert.equal(await page.evaluate(()=>published),undefined);
  assert.equal(await page.getByRole("dialog",{name:"Review announcement"}).count(),0);
  await page.getByRole("button",{name:"Publish announcement"}).click();
  const review=page.getByRole("dialog",{name:"Review announcement"});
  assert.equal(await review.getByLabel("Formatted announcement preview").textContent(),"Fixture announcement");
  assert.equal(await review.locator(".announcement-review-preview span").first().evaluate(el=>el.style.fontSize),"43px");
  assert.equal(await page.evaluate(()=>published),undefined);
  await review.getByRole("button",{name:"Back to editing"}).click();
  assert.equal(await page.evaluate(()=>published),undefined);
  await page.getByRole("button",{name:"Publish announcement"}).click();
  await review.getByRole("button",{name:"Confirm and publish"}).click();
  await page.getByText("Announcement scheduled.",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>published.p_start),"2026-12-13T21:00:00.000Z");
  const saved = await page.evaluate(()=>published.p_presentation);
  assert.deepEqual(saved.titleRuns,[{start:0,end:7,bold:true}]);
  assert.deepEqual(saved.messageRuns,[{start:0,end:7,italic:true,size:43},{start:8,end:20,underline:true,font:"amiri"}]);
  await page.getByRole("button",{name:"Edit",exact:true}).click();
  assert.equal(await titleEditor.textContent(),"Fixture title");
  assert.equal(await titleEditor.locator("span").first().evaluate(el=>el.style.fontWeight),"700");
  assert.equal(await bodyEditor.locator("span").first().evaluate(el=>el.style.fontSize),"43px");
  await titleEditor.fill("Renamed notice");
  await page.getByRole("button",{name:"Save changes"}).click();
  await review.getByRole("button",{name:"Confirm changes"}).click();
  await page.getByText("Announcement updated.",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>published.p_id),1);
  await page.getByText("Renamed notice",{exact:true}).waitFor();
  await page.locator("#developerAnnouncementList").getByRole("button",{name:"Stop",exact:true}).click();
  await page.getByText(/Stopped ·/).waitFor();
  page.once("dialog",dialog=>dialog.accept());
  await page.getByRole("button",{name:"Delete",exact:true}).click();
  await page.getByText("No announcements yet.").waitFor();
  await page.getByRole("tab",{name:"General"}).click();
  await page.locator("#developerActivityShortcut").uncheck();
  assert.equal(await page.evaluate(()=>window.SevtAnnouncements.shortcutHidden()),true);
  await page.getByRole("button",{name:"Exit developer mode"}).click();
  assert.equal(await page.locator("#sevtDeveloperPanel").isVisible(),false);

  notice = [{id:1,kind:"notice",message:"<b>Fixture notice</b>",direction:"rtl",
    starts_at:new Date(Date.now()-10000).toISOString(),ends_at:new Date(Date.now()+60000).toISOString()}];
  await page.evaluate(()=>noticeUi.refresh());
  assert.equal(await page.locator("#strip .sevt-notice-track").textContent(),"<b>Fixture notice</b>");
  assert.equal(await page.locator("#strip span").getAttribute("dir"),"rtl");
  assert.equal(await page.locator(".sevt-notice-popup").count(),0, "Guests see the ticker only");
  await page.evaluate(()=>{noticeUid="signed-in"; noticeUi.render();});
  await page.evaluate(()=>noticeUi.refresh());
  assert.equal(await page.locator(".sevt-notice-popup").count(),0, "Existing notices do not pop up on arrival");
  await page.clock.fastForward(1000);
  const now = await page.evaluate(()=>Date.now());
  notice[0]={...notice[0],id:4,activated_at:new Date(now).toISOString(),ends_at:new Date(now+60000).toISOString(),
    presentation:{mode:"solid",color:"#ffe000",font:"mono",size:36,bold:true}};
  await page.evaluate(()=>noticeUi.refresh());
  await page.locator(".sevt-notice-popup").waitFor();
  assert.equal(await page.locator("#strip .sevt-notice-track").evaluate(el=>getComputedStyle(el).fontSize),"36px");
  const viewport = page.viewportSize();
  const box = await page.locator(".sevt-notice-popup").boundingBox();
  assert.ok(Math.abs(box.x + box.width/2 - viewport.width/2) < 2);
  assert.ok(Math.abs(box.y + box.height/2 - viewport.height/2) < 2);
  await page.clock.fastForward(3700);
  assert.equal(await page.locator(".sevt-notice-popup.removing").count(),1);
  await page.clock.fastForward(400);
  assert.equal(await page.locator(".sevt-notice-popup").count(),0);
  await page.evaluate(()=>window.SevtAnnouncements.start({...noticeOptions,audience:"plexla"}));
  await page.evaluate(()=>noticeUi.refresh());
  assert.equal(await page.locator(".sevt-notice-popup").count(),0);
  const direction = () => page.locator("#strip span").evaluate(track => {
    const animation = track.getAnimations()[0];
    animation.pause();
    animation.currentTime = 0;
    const start = track.getBoundingClientRect().left;
    animation.currentTime = animation.effect.getTiming().duration / 2;
    return track.getBoundingClientRect().left - start;
  });
  assert.ok(await direction() > 0, "Arabic enters from the left and moves right");
  notice[0] = {...notice[0], direction:"ltr", id:2};
  await page.evaluate(()=>noticeUi.refresh());
  assert.ok(await direction() < 0, "English enters from the right and moves left");
  notice=[];
  await page.evaluate(()=>noticeUi.refresh());
  assert.equal(await page.locator(".sevt-notice-popup").count(),0);
  notice=[{id:3,kind:"notice",message:"Opt-out fixture",direction:"ltr",
    starts_at:new Date(Date.now()-10000).toISOString(),ends_at:new Date(Date.now()+60000).toISOString()}];
  await page.evaluate(()=>localStorage.setItem("sevt.announcements.popups","off"));
  await page.evaluate(()=>noticeUi.refresh());
  assert.equal(await page.locator(".sevt-notice-popup").count(),0);
  assert.equal(await page.locator("#strip").isVisible(),true);
  await page.clock.fastForward(62000);
  await page.clock.fastForward(500);
  assert.equal(await page.locator("#strip").isVisible(),false);

  await page.locator("#siniDockBtn").click();
  await page.locator("#outside").click();
  assert.equal(await page.locator("#siniPanel").isVisible(),true);
  await page.locator("#siniDockExit").click();
  assert.equal(await page.locator("#siniPanel").isVisible(),false);
  await page.locator("#siniDockBtn").click();
  await page.locator("#outside").tap();
  assert.equal(await page.locator("#siniPanel").isVisible(),false);
  await page.locator("#siniDockBtn").click();
  await page.locator("#siniDockClose").click();
  assert.equal(await page.locator("#siniPanel").isVisible(),false);
  await page.addScriptTag({content:`
    var currentProfile={username:"Sinistero",birthday:"2000-01-01"};
    var AVATARS=["fixture"], pfAvatar="", avatarShape="round", activeEmblem="";
    var badgesFor=()=>({}), avatarHtml=()=>"", updateAuthUI=()=>{};
    var basic, details;
    var sb={auth:{async getSession(){return {data:{session:{user:{id:"developer"},access_token:"fixture"}}};},updateUser(){}},
      from(){ return {update(values){basic=values;return {eq(){return Promise.resolve({});}};}};}};
    var oldRequest=window.SevtActivity.request;
    window.SevtActivity.request=async function(name,args,token) {
      if(name==="sevt_profile_details_get") { assertToken(await token()); return {first_name:"Sample"}; }
      if(name==="sevt_profile_details_save") { assertToken(await token()); details=args; return {first_name:args.p_first_name}; }
      return oldRequest(name,args);
    };
    function assertToken(value){if(value!=="fixture") throw Error("Missing fixture session");}
    ${profile}
    renderProfileTab($("#settings"));
  `});
  await page.locator("#pfFirstName").fill("Edited");
  await page.locator("#pfBirthday").fill("2000-01-01");
  assert.match(await page.locator("#pfAge").textContent(),/^Age \d+$/);
  await page.locator("#pfOccupation").fill("Engineer");
  await page.locator("#pfInterests").fill("Books");
  await page.getByRole("button",{name:"Save profile"}).click();
  assert.equal(await page.evaluate(()=>basic.username),"Sinistero");
  assert.equal(await page.evaluate(()=>details.p_first_name),"Edited");
  assert.equal(await page.evaluate(()=>details.p_interests),"Books");
  assert.deepEqual(errors,[]);
  console.log("PASS eight clicks, token panel, Dubai schedule, ticker and opt-out, chat close behavior, and private profile editing");
} finally { await browser.close(); }
