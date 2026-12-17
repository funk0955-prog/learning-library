id: fb-marketing-book-skills-happywan
title: 七本行銷書做成 Claude Skills，再用 Higgsfield HappyWan 做影片廣告
author: Lynexaai
type: video
category: AI 工具
source: Facebook 分享／Lynexaai／https://www.facebook.com/reel/1621432533117574
blurb: 七個行銷書技能免費開源；技能本身不花錢，用 Claude 串 Higgsfield 生成影片要付費點數
date: 2026-12-07
added: 2026-12-09

## 重點摘要

### 一、這支影片在介紹什麼

這支影片大約七十九秒，介紹兩件事。

第一件，有人把**七本行銷書**的方法整理成 Claude 的**技能（Skill）**，而且是**免費開源**的。裝好之後，不必一本一本買來研究，就可以請 Claude 照這些書的方法，幫你看品牌定位、內容、找客人和定價。

第二件，Claude 幫你把銷售方案想好之後，可以在 Claude 裡直接接上 **Higgsfield**，用它新上線的 **HappyWan** 模型，把方案做成一支影片廣告。

影片說的七本行銷書，是 Wondel.ai 在 GitHub 公開的技能包裡的七個技能。影片本身沒有念出書名，這七個是對照影片講的四大問題，以及同一個技能包的整理資料確認的。

### 二、四個問題，對應七本書

影片把創作者常遇到的問題分成四個。

第一，**品牌定位**。這個年代大家都可以複製你的產品，但複製不了你的定位。對應的書是《Obviously Awesome》和《Building a StoryBrand》，幫你找出顧客為什麼要選你，以及怎麼把訊息講到一聽就懂。

第二，**吸引注意力**。對應的是《Contagious》和《Made to Stick》，講什麼樣的內容會讓人忍不住分享，怎麼讓訊息記得住。

第三，**獲取潛在客戶**。對應的是《Scorecard Marketing》和《Predictable Revenue》，講怎麼用各種工具找到目標客群，例如用測驗型的診斷來吸引和篩選潛在客戶。

第四，**提高營收**。對應的是《$100M Offers》，講怎麼在價格不變的情況下，給顧客更高的價值，讓客人選你。

### 三、技能不是書的全文

要知道，這些技能是把書裡的**方法論**整理成 Claude 看得懂的說明，不是把整本書放進去。每個技能最後會給一個十分滿分的診斷表，告訴你哪裡還不夠，而不是只說「很好」。想要深入的案例，還是要看書。

### 四、接著用 HappyWan 做影片廣告

影片說，當 Claude 幫你把銷售方案優化好之後，可以直接在 Claude 裡透過 Higgsfield 的 **HappyWan** 模型，做成一支影片廣告。它說這個模型的成本只有 **Seedance 2.5** 的四成，所以在同樣的預算下，可以多試幾個不同的影片開場，看哪一種最吸引顧客。

HappyWan 可以做**電影級畫面**、**UGC 風格影片**和**產品廣告**。影片說畫面裡那三支示範片都是 HappyWan 生成的。

### 五、怎麼接上 Higgsfield

影片最後示範接法：在 Claude 打開設定，進入 **Connector（連結器）**，新增一個自訂連結器，命名為 Higgsfield，貼上網址，點擊連結，再登入 Higgsfield 帳號就可以了。影片畫面上的網址在音訊裡聽不到。官方說明寫的網址是 https://mcp.higgsfield.ai/mcp 。

結尾它請大家留言「Wan」，說會把完整的安裝教學和連結傳給你。那份筆記是私訊給留言的人，我們這邊沒有拿到，所以下面的上手步驟是依照官方說明和 GitHub 上的技能包整理的。

## 怎麼開始用

### 一、先弄清楚要準備哪兩個東西

一個是**七個行銷書技能**，來源是 GitHub 的 wondelai/skills：https://github.com/wondelai/skills ，瀏覽用的網站是 https://skills.wondel.ai 。這七個技能是免費的，授權是 MIT 開源。

另一個是 **Higgsfield**，官方網站是 https://higgsfield.ai 。要用它在 Claude 裡生成影片，需要 Higgsfield 的點數。

### 二、要不要錢

技能本身免費，不收錢。

Claude 這邊，官方價格頁寫：免費方案是零美元，Pro 月繳二十美元、年繳折合每月十七美元，Max 每月一百美元。官方說明寫，上傳自己的技能，免費方案也可以用，但要先打開「程式碼執行與檔案建立」。

Higgsfield 這邊，官方價格頁在二〇二六年十二月九日更新的版本寫：免費方案每月零點數；Starter 每月十九美元，每月兩百七十點；Plus 月繳五十九美元、年繳折合每月三十美元，每月一千兩百點。Plus 以上寫明包含全部模型和功能，Starter 只寫部分模型，價格頁沒有寫 Starter 能不能用 HappyWan。

官方說明也寫，透過 Claude 連結器生成的內容，一律照標準費率扣 Higgsfield 點數，網站上的免費次數在連結器裡不能用；另外寫明需要有效的付費訂閱。所以**要在 Claude 裡用 HappyWan 做影片，就要準備 Higgsfield 的付費方案**。

HappyWan 的點數，官方部落格寫：十六比九、有聲音、沒有參考素材的情況下，七百二十 p 每秒三點五點，一千零八十 p 每秒六點七五點。換算下來，五秒七百二十 p 是十七點五點，四十五秒一千零八十 p 是三百零三點七五點。實際扣多少，按下生成之前按鈕上會顯示。

### 三、第一步：把七個技能放進 Claude 網頁版

如果你平常是用網頁或手機上的 Claude，不用裝程式，照這樣做。

1. 打開 https://github.com/wondelai/skills ，找到這七個資料夾：obviously-awesome、storybrand-messaging、contagious、made-to-stick、scorecard-marketing、predictable-revenue、hundred-million-offers。
2. 每個資料夾裡都有一個 SKILL.md，有的還有 references 資料夾。把一個技能資料夾壓成一個 zip，zip 最外層要是那個資料夾本身。
3. 在 Claude 的設定裡，找到 Capabilities，打開「Code execution and file creation」，中文介面可能叫「建立和編輯檔案」。
4. 到 Customize 裡的 Skills，按新增，選上傳技能，把 zip 傳上去，再把它打開。新版介面也可能在側邊的 Plugins 裡，按 Add，選 Upload plugin。
5. 開一個新對話，直接點名技能。例如：「用 hundred-million-offers 技能，幫我把這個便當方案打分數，指出哪裡不夠吸引人，再改寫成讓人難以拒絕的方案。」

### 四、用 Claude Code 的話

如果你用的是電腦上的 Claude Code，可以用一行指令一次裝好七個：

npx -y skills add wondelai/skills --skill obviously-awesome storybrand-messaging contagious made-to-stick scorecard-marketing predictable-revenue hundred-million-offers --agent claude-code -y

這需要先裝好 Node.js 和 Claude Code，Claude Code 要 Pro 以上的方案。對不熟電腦指令的人，上一節的網頁上傳比較簡單。

### 五、把 Higgsfield 接進 Claude

1. 先在 https://higgsfield.ai 註冊帳號。要生成影片，需要有點數的付費方案。
2. 在 claude.ai 或 Claude 桌面版，打開設定裡的 Connectors（連結器）。
3. 按新增自訂連結器，名稱填 Higgsfield，網址貼上 https://mcp.higgsfield.ai/mcp 。
4. 按 Connect，在跳出的視窗登入 Higgsfield 並允許。
5. 回到對話，打開加號選單裡的 Connectors，確認 Higgsfield 有打開。可以先問：「我的 Higgsfield 點數還有多少？」它答得出來就代表接好了。

### 六、從方案到影片的順序

先用技能把方案想清楚，再做影片。例如先請 Claude 用技能幫你檢查定位和方案，拿到改好的版本，再請它：「用 Higgsfield 的 HappyWan，把這個方案做成一支十五秒的直式影片廣告，做三個不同的開場。生成前先告訴我要扣多少點，等我確認再做。」

這樣點數花在已經想清楚的方案上，也可以比較不同開場哪個比較吸引人。上傳前再看一次：產品樣子和實際一樣嗎、價格和優惠寫對嗎、畫面上的字有沒有錯字。

## 逐字稿

### 一、七本行銷書變成 Claude 技能

什麼？竟然有人把七本世界頂級的行銷書籍，全部變成了 Claude 的 Skill。現在你根本不用一本一本買來研究，就能讓 Claude 運用這些商業策略，幫助你事業成長。

### 二、四大問題

這些能力可以解決每一位創作者都會遇到的四大問題。

第一，品牌定位。這個年代大家都可以複製你的產品，但他們無法複製你的定位。這本書可以幫你找出，身為顧客為什麼要選擇你。

第二，吸引注意力。想抓住觀眾的眼球，這本書會告訴你什麼樣的內容，會讓大家忍不住想要分享。

第三，獲取潛在客戶。想要獲取更多潛在客戶，這本書會告訴你，如何透過各種工具，幫助你找到目標客群。

第四，提高營收。如果你想賺更多錢，這本書會教你，如何為顧客提高更高的價值，讓客人選擇你。

### 三、用 HappyWan 做成影片廣告

而最棒的地方是什麼呢？當 Claude 幫你優化銷售方案後，你就可以直接在 Claude 裡，透過 Higgsfield HappyWan 模型，將它製作成一支影片廣告。

而且它的成本只有 Seedance 2.5 的百分之四十，所以你可以在相同的預算下，測試不同的影片開場，看看哪一種最容易吸引到顧客。

### 四、HappyWan 能做什麼

那 HappyWan 到底可以做到什麼？電影級畫面、UGC 影片、產品廣告。這三支影片全部都是使用 HappyWan 生成的，直接將 AI 影片提升到全新的層次。

### 五、怎麼在 Claude 裡接上 Higgsfield

如果你想在 Claude 裡面使用這個功能，只需要打開設定，進入 Connector，新增一個自訂連結器，命名為 Higgsfield，並貼上這段網址，點擊連結，再登入你的 Higgsfield 帳號就可以了。

留言「Wan」，我把完整安裝教學以及連結傳送給你。
