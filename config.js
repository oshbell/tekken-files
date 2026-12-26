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
  // ★公開前に必ず自分たちの合言葉に書き換えて、部員にだけ伝えてください。
  // 空文字にすると合言葉なし（誰でも入れる）になります。
  // ※簡易ガードです。config.js を見れば合言葉が分かるため、完全な認証ではありません。
  PASSPHRASE: "tekken",
  MAX_FILE_MB: 50,         // 1ファイル上限（Supabase無料枠は50MBまで）
};
