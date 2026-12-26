// ============================================================
// 鉄研ファイル共有サイト 設定
// ここだけ書き換えれば動きます（公開前に必ず設定）
// ============================================================
// 1. https://supabase.com でプロジェクトを作成
// 2. Storage でバケットを作成（例: tekken-files）。Publicバケット推奨
//    （部内限定にしたい場合はPrivate＋署名URL運用。README参照）
// 3. Project Settings > API から URL と anon public key をコピー
// 4. 下の2つに貼る。空のままだと「デモモード」（ブラウザ内だけ）で動きます
window.TEKKEN_CONFIG = {
  SUPABASE_URL: "https://mstqavhsjupcfvjrhwkz.supabase.co",        // 例: "https://xxxxxxxx.supabase.co"
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1zdHFhdmhzanVwY2Z2anJod2t6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgyODA2MDgsImV4cCI6MjExMzg1NjYwOH0.H740ohmgXFXvlcbCWY5SZeyjp0oyIz3mh6le-4OfNFI",   // anon public key（service_roleキーは絶対に貼らない）
  BUCKET: "tekken-files",  // Storageのバケット名
  SITE_TITLE: "鉄研ファイル共有",
  // サイト全体の合言葉（入場ゲート）。開いた直後に合言葉入力画面が出て、
  // 合わないと一覧・アップロード・ダウンロード画面に進めません。
  // 合言葉は毎週月曜00:00（日本時間）に自動で変わります（例: H2-207）。
  // 枕草子BOTの /aikotoba コマンド、または毎週月曜のDiscord通知で確認してください。
  // 下の種（seed）はBOT側（Railwayの AIKOTOBA_SEED）と必ず同じ値にすること。
  // 種を変えると合言葉が総入れ替えになります。
  // ※簡易ガードです。config.js と app.js を見れば合言葉を計算できるため、
  //   完全な認証ではありません。URLと合言葉は部員にだけ伝えてください。
  WEEKLY_PASSPHRASE: true,
  PASSPHRASE_SEED: "tekken-files",
  // WEEKLY_PASSPHRASE が false のときだけ使う固定合言葉（空文字で合言葉なし）
  PASSPHRASE: "",
  MAX_FILE_MB: 50,         // 1ファイル上限（Supabase無料枠は50MBまで）
};
