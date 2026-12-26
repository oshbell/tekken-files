# 鉄研ファイル共有サイト

写真＋資料を部員で共有する静的サイト。保存先は Supabase Storage（無料枠）想定。
サーバー不要で、HTML/CSS/JS 3ファイル＋設定ファイルだけ。

## ファイル
- `index.html` … 画面
- `style.css` … 見た目
- `app.js` … アップロード／一覧／ダウンロード／ギャラリー／検索／削除
- `config.js` … **設定はここだけ**

## セットアップ（公開担当向け）
1. https://supabase.com でプロジェクト作成（無料）
2. 左メニュー **Storage** → **New bucket**
   - 名前: `tekken-files`
   - **Public bucket** にチェック（URLを知れば誰でも見られる。部内限定にしたい場合は下記参照）
3. Storage → Policies で、バケット `tekken-files` に以下を許可するポリシーを作成
   - SELECT（閲覧・一覧）: `bucket_id = 'tekken-files'`
   - INSERT（アップロード）: `bucket_id = 'tekken-files'`
   - DELETE（削除）: `bucket_id = 'tekken-files'`
   ※ 誰でもアップロード・削除できる設定になる。合言葉は簡易ガードで、
     完全な認証ではない。本格的に部員だけにしたい場合は Supabase Auth 導入が必要。
4. **Project Settings → API** から
   - Project URL → `config.js` の `SUPABASE_URL`
   - `anon` `public` キー → `SUPABASE_ANON_KEY`
   ※ `service_role` キーは絶対に貼らない（全権限が漏れる）
5. フォルダごと静的ホスティングに置く
   - GitHub Pages / Cloudflare Pages / Netlify など無料で可
   - ローカル確認は `python3 -m http.server` などで開く（file:// でも概ね動く）

## 合言葉（週替わり・自動）
- サイトを開くと最初に合言葉入力画面が出る。合わないと
  一覧・アップロード・ダウンロード画面に進めない
  （解除状態はこのタブでその週の間だけ保持。週が変わると再入力）
- 合言葉は**毎週月曜00:00（日本時間）に自動で変わる**編成名形式
  （英字1文字＋数字1桁-数字3桁、例: `H2-207`。入力は小文字でも可）。
  手作業での書き換えは不要。2026-12-21週は指定により `H2-207` 固定
- 今週の合言葉は枕草子BOTの `/aikotoba` コマンドで確認できる。
  BOTに通知先チャンネル（Railway環境変数 `AIKOTOBA_CHANNEL_ID`）を
  設定すると、毎週月曜09:00にそのチャンネルへ自動通知される
- 仕組み: サイト（`app.js`）とBOT（`bot.py`）が共通アルゴリズムで
  「その週の月曜日の日付＋種（seed）」から合言葉を計算する。
  種は `config.js` の `PASSPHRASE_SEED` とBOT側の `AIKOTOBA_SEED` で
  **必ず同じ値**にすること（初期値は両方 `tekken-files`）。
  種を変えると合言葉が総入れ替えになる
- 固定合言葉に戻したい場合は `config.js` の `WEEKLY_PASSPHRASE` を
  `false` にして `PASSPHRASE` に合言葉を書く（空文字で合言葉なし）
- ※簡易ガード。`config.js` と `app.js` を見れば合言葉を計算できるし、
  PublicバケットのファイルURLを直接知る人は閲覧できる。完全な部内限定には
  Privateバケット＋署名URL or Supabase Auth が必要

## 使い方
- 合言葉を入れて入場
- ドラッグ＆ドロップ or クリックで複数アップロード
- 分類は自動（画像→写真、それ以外→資料）。手動指定も可
- 写真はギャラリー表示、クリックで拡大プレビュー
- 資料は一覧表示。検索・並び替え・ダウンロード・削除あり
- 保存キーは `photos/日時_ファイル名` `docs/日時_ファイル名` 形式
  （日本語名の文字化け回避のため日時を付与）

## デモモード
`config.js` 未設定（URL/キー空）の場合、ブラウザ内メモリだけで動くデモモードになる。
アップロードしたファイルはリロードで消える。画面確認用。

## 注意
- Supabase無料枠: Storage 1GB、1ファイル最大50MB（config.js の MAX_FILE_MB）
- PublicバケットはURLを知る人は閲覧可能。個人情報や部外秘資料は置かない
- 部内限定にしたい場合: Privateバケット＋署名URL（createSignedUrl）への
  改修、または Supabase Auth でログイン必須にする改修が必要
