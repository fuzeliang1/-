> 這是 2026-12-23 擴充時的分工規格，留作參考；介面約定以程式碼為準。

# 《借殼逃生》擴充：共同規格
專案：專案根目錄 （純靜態網頁，three.js r150+ 全域 THREE，非模組 script，直接開 index.html 就能玩；不是 git 專案，**絕對不要動別人負責的檔案**）
使用者的要求：「關卡可以增多點，並且獎勵反饋增強，讓人越玩越爽。玩法也可以增加」。
現有品質很高（陶瓷、海洋、手作童趣的美術；文案是繁體中文、口語、不誇張）。新東西要像同一個人做的：同樣的配色邏輯、材質、程式風格（緊湊、註解用繁體中文說明「為什麼」）。

## 分工（檔案所有權）
- 主代理：config.js（A 可改 ZONES 後四筆的顏色）、meta.js、track.js、run.js、main.js、fonts/
- A 海域與障礙：models2.js
- B 道具、頭目、特效：fx.js、world.js、sea.js、crab.js、post.js
- C 聲音：audio.js
- D 介面：ui.js、index.html
規則（config/meta/track/run）已經完成而且通過測試，請直接讀那幾個檔案了解資料。需要別人的檔案改動時，寫在最後的回報裡，不要自己改。

## 資料（run = G.game.run, seg = run.seg）
- G.ZONES 八個海域：0 reef 1 wreck 2 night 3 bone 4 ice 5 vent 6 palace 7 bloom。
- G.STAGES 40 關、G.CHAPTERS 8 章、G.goalText(goal)、G.POWERS、G.UPGRADES、G.WORD、G.SHELLS（8 種，新增 drum 太鼓、lamp 紙燈籠、ingot 金元寶）。
- seg.items：{kind:'shell'|'power'|'letter'|'chest'|'ammo', type, s, x, y, got}。power 的 type = magnet/double/bubble/slow；letter = 'L0'..'L3'（借殼逃生）；chest = 'chest'；ammo = 'ammo'（海膽砲彈，撿到自動射向章魚王）。
- seg.pads：{type:'spring'|'surge', s, x, lane, used}。spring 水母彈床（圓的，直徑約 2 公尺，貼地高 ≤ .5）；surge 加速水流（一條車道寬 2.2、長約 4 公尺的發光箭頭水流，貼地）。
- seg.pearls：{s,x,y,got,pull,big,fever}。**執行中會變長**（狂潮、過關時 push 新的進來）。big = 大珍珠，值 10 顆。
- seg.goal：終點線在這一段的 s（只有最後一段有）。
- 新障礙 type（碰撞盒見 track.js 的 TYPES，原點在底部中央，x 橫向、y 向上、路往 -Z 前進，玩家從 +Z 方向看過來）：iceblock icebar icicle / lavarock lavabar chimney / goldpot archway lion / mushroom vine crystal / puffer（可踩）slider（位置用 run.obX(o)）tentacle（X，o.from 是從哪一側伸進來 ±1）tentlow（J，橫掃在地上）。RR 類（icebar lavabar archway vine）一律橫跨三車道，底緣要在 1.12 以上、看得出要滾過去；J 類高約 .9 單車道；X 類單車道寬 ≤1.96。
- run 狀態：mult(1–8) chain chainT(剩餘秒，滿 G.CFG.COMBO_T) gauge(0–1) fever(剩餘秒) feverMax surge won wonT pow{magnet,double,bubble,slow}(剩餘秒) powMax letters[4](0/1) hpBoss maxBoss stage flying mighty rate near stomps fevers…
- run.events 丟出的事件（main.js 的 react 會接，再呼叫各模組）：原本的 + combo{mult} comboend fever{t} feverend surge{p} surgeend spring{p} stomp{o} perfect{o} near{o} quake{n,wide} power{type,it} powerend{type} shield big{p} letter{i,got,again,it} word{pearls} chest{it} ammo{it} bosshit{hp,max} win{why:'goal'|'boss'} land{hard}

## 介面約定（main.js 會照這些名稱呼叫，全部要存在、缺資料時不能丟錯）
### B：World 要新增
- `w.boss(on)`：章魚王出場／退場。出場後 world.update 每格自己依 run 決定位置（浮在前方約 30–38 公尺、路的上方，轉彎時平滑移到新的路上；轉角前浮在水牆之上），有呼吸、眨眼、觸手擺動；`w.bossHit(k)`（k=剩餘血量比例，被砲彈打中：閃白、縮一下、換表情）；`w.bossDown()`（打倒：翻白眼、旋轉、往水裡沉、大量水花珍珠）。
- `w.shoot(x,y,z,done)`：海膽砲彈從螃蟹飛向章魚王的拋物線＋尾跡，命中時呼叫 done()（約 .45 秒；沒有頭目就直接 done）。
- `w.pickup(kind,type,x,y,z,col)`：撿到東西的爆開特效（比珍珠華麗：光環＋彩色碎光）。
- `w.ring(x,y,z,col,r)`：貼地擴散的震波環（落地、震波、踩扁用）。
- `w.fountain(x,y,z)`：慶祝噴泉（彩紙＋珍珠），過關、集滿字、頭目倒下時用。
- `w.aura(state)`：每格呼叫，state={x,y,z,yaw,fever:0–1,magnet:0–1,bubble:0–1,double:0–1,surge:0–1,slow:0–1,mult}（世界座標已扣 base；0 就隱藏）：狂潮時金色光焰與拖尾、吸珠光圈、泡泡盾包住螃蟹、水流拖尾。
- 終點線 seg.goal：一座橫跨路面的彩旗貝殼拱門＋格子地線，遠遠就看得到、會招手。衝線特效由 main 觸發 fountain。
- Crab：`crab.big`（0–1，狂潮時放大到約 1.45 倍，main 會設定目標值，內部自己平滑）與 `crab.cheer`（0–1，過關時面向鏡頭跳舞揮鉗）。crab.setShell 支援新殼。
- Post.u 新增 `gold`（0–1，狂潮：邊緣金光、稍微提高飽和與泛光）、`flash`（0–1，一瞬間的亮閃）、`cool`（0–1，慢動作：偏冷、輕微暗角）、`dim`（0–1，「dark」關卡：邊緣明顯變暗但前方路面看得清楚）。
### C：audio
- 每海域一套編制（KIT 變 8 組，zone 0–7，不能再用 &3）。`audio.fever=true/false`：配樂加速感／加層（例如升八度的主奏、四四拍大鼓、亮鈸），退出時自然收回。`audio.boss=true/false`：頭目戰版本（更緊迫的低音與鼓）。`audio.mode='win'`：過關曲（短、開心、循環也不煩）。
- fx 名稱：combo（呼叫 `fx('combo', mult)`，mult 越高音越高）、comboend、fever、feverend、surge、spring、stomp、perfect、quake、power、powerend、shield、big、letter（`fx('letter', 第幾個)` 0–3 依序往上）、word、chest、ammo、bosshit、bossdown、win、star（`fx('star', 0|1|2)`）、chestopen、mission、count（結算數字跳動的短滴答，可高頻呼叫）、unlock、gift。原有的都保留。fx 要多接第二個參數。
### D：UI
- ui.show 新增畫面 'map'（關卡地圖）、'win'（過關結算）、'quest'（任務＋升級）。標題主按鈕「開跑」直接玩下一個還沒過的關卡（按鈕上標出關卡編號與名稱），另有「關卡」「無盡」「殼鋪」「任務」。
- 建構時的回呼 on 新增：play(stageId)、endless()、map()、quest()、next()（下一關）、upgrade(key)、claim()（領每日獎勵）。既有 start/again/home/pause/resume/shop/closeShop/buy/pick/mute/click 保留；從 map/quest 返回用 back()。
- `ui.setSave(save)`：save 會多出 stars:{'1-1':[true,false,true]}（每關曾拿過的星，布林陣列）、next:'1-3'（下一個沒過的關卡 id；全破時是 null）、open:number（最遠可玩的關卡 idx，≤ open 的都能玩）、bestStage:{'1-1':分數}、missions:[{text,have,n,prize}]×3、up:{magnet:0..5,double,bubble,slow,fever}、gift:{day:連續天數,pearls:數量}|null（有值＝今天還沒領，在標題顯示可領的禮物）。欄位可能缺，要有預設值。
- `ui.intro(stage)`：開場卡片（關卡編號、名稱、三個目標、news 新玩法說明），約 2.4 秒自動消失，不擋操作、不擋住路面中央下方；`ui.intro(null)` 立刻收掉。
- `ui.hud(h)` 多收：mult, chain(0–1 倍率的剩餘時間比例), gauge(0–1), fever(0–1 剩餘比例，0=沒發動), pows:[{type,k}](k=剩餘比例), letters:[0/1×4]|null, goal:{have,len}|null（關卡進度條，剩多少公尺）, boss:{hp,max}|null, rate(目前總倍率), chests。
- `ui.gain(text, kind)`：分數飛字（跟 pop 分開，靠近螃蟹的位置、快速上飄、可同時多個、有上限 6 個）；`ui.bang(text, sub, kind)`：畫面中央的大字慶祝（「狂潮！」「×5」「借殼逃生！」「章魚王倒下！」），kind = fever|combo|word|boss|goal；`ui.flash(color)`：全螢幕閃一下（淡，尊重 reduced-motion）；`ui.purse(n)`：珍珠數字彈一下。
- `ui.win(r)`：r={stage, score, isBest, best, dist, pearls, prize, total, stars:[b,b,b], old:[b,b,b], near, topMult, fevers, missions:[{text,n,was,have,prize,done}], chests:[{kind,pearls}], next:下一關 stage|null, newShell:null}。演出順序：標題→星星一顆顆蓋章（每顆呼叫 on.sfx('star',i)）→分數跳動（on.sfx('count')）→寶箱讓玩家點開（不點 2 秒自動開；on.sfx('chestopen')）→任務進度條→按鈕。任何時候再按一次就快轉到底；按鈕從一開始就能按（節奏不能拖慢想連玩的人），Enter／空白鍵＝下一關。
- `ui.over(r)`（失敗／無盡結束）r 多了：stage|null, togo（離終點還差幾公尺，頭目關是剩餘血量）, len, topMult, fevers, missions, chests。關卡失敗要顯示「只差 xx 公尺」和進度條，主按鈕是「再試一次」。
- on.sfx(name, arg)：UI 要播音效時呼叫。

## 測試工具（都在 tools）
- `node shot.mjs <輸出前綴的絕對路徑> <腳本.js> [寬x高]`：無頭 Chrome 開遊戲、跑腳本、截圖、列出主控台錯誤（three.min.js 棄用警告可忽略）。範例 demo.js：`play({stage:'3-1', at:200})` 會快轉到 200 公尺並交給自動駕駛，`await sleep(ms)`、`await shot('a')`、`await run('頁面內的 JS')`。直接 `node shot.mjs` 每次約 10–20 秒，一次只開一個，腳本裡一次拍多張比較省。自己的腳本寫在 暫存資料夾/<你的代號>/，截圖也放那裡。
- 其他代理同時在改自己的檔案，若出現不是你檔案造成的錯誤，先等一下再試；仍有就回報，不要去修。main.js 正由主代理改寫，還沒接上的功能請在腳本裡直接呼叫你的方法測試。
- 截圖要用 Read 打開親眼看，不好看就改到好。不要發布、不要上網、不要再開子代理。
- 效能：手機也要跑得動。幾何合併、InstancedMesh、共用材質；每格不要配置大量物件；不要在跑步途中第一次建立新著色器（要在 warm() 時就編好）。
- 尊重 prefers-reduced-motion（閃光、震動減弱）。

最後回報（精簡）：做了什麼、對外的函式名稱、需要主代理處理的事、已知問題。沒測過的要說沒測過。

# 追加（使用者中途提出）：跑出海底之後上岸，到沙灘繼續跑
- 現在共 10 個海域／50 關／10 章：ZONES 多了 8 beach「金沙灘」、9 dusk「夕陽碼頭」，兩者 `land: true`：**兩旁沒有水牆**，是開闊的沙灘與天空。第 8 章打完（8-5）＝跑出海面，9-1 是上岸第一步。無盡模式的順序也接上這兩區。
- 新障礙 type：sandcastle（J）netbar（R，單車道也會用、也會橫跨三車道）parasol（X）／cooler（J）bunting（R，單車道與三車道）icecart（X）。
- 新代理 E 負責 js/beach.js（已在 index.html 載入，順序 models2.js → beach.js → fx.js → world.js）。E 透過 `G.LAND`、`G.DECOR_MORE`、`G.OB_VIEW` 等掛鉤加東西，不改 world.js。
- B 在 world.js 的 SegView 加掛鉤：`const land = G.ZONES[seg.zone].land && G.LAND.build;` 為真時，不呼叫 seabed()／water()／swim() 以及 ground() 裡的 swash 浪花，改呼叫 `G.LAND.build(view)`；view 提供既有的 mesh/inst/hill/own/live/walls/at/s0/s1/first/seg/w/R。`G.LAND.init(world)` 在 World 建構完材質與模型後呼叫一次（E 在裡面建共用材質、幾何與固定背景，例如海平線），`G.LAND.update(world, dt, run, cam)` 每格呼叫一次，`G.LAND.warm(world, on)` 在 warmFx／coolFx 裡呼叫。decor() 照常執行（路邊佈景換成沙灘的）；corner() 照常。`G.LAND.sand`（若有）取代沙岸材質、`G.LAND.road[zoneId]`（若有）取代路面材質。這些掛鉤都要容忍 G.LAND 是空物件。
- 轉角處鏡頭 confine 仍照舊（W 範圍內），所以 W 之外的東西只要好看，不會撞到。
