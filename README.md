# AgoraMind

Yahoo!ファイナンス掲示板の前営業日大引け以降に「スト高」「ストップ高」「S高」（Ｓ高・s高も含む）「ロケット」「🚀」のいずれかを含む投稿が1件でもある日本株を探す専用アプリ。

## V1 scope
- ユーザーが手動で開始する1日1回（JST）の単発分析。寄り付き前の利用を推奨するが、開始時刻による制限は設けない。常時巡回・Cronによる自動収集は行わない。
- 該当候補の株価を確認後、超低位株を除外。暫定条件は最新確認済み株価が100円以下、または株価が未確認・不正な銘柄。閾値は設定可能。
- 掲示板全体の公式コメント検索を検索語ごとに利用し、本文の完全一致部分文字列と日時を通常コードで照合。銘柄ごとに重複を除去する。投稿数・頻度によるランキングは行わず、銘柄コード順に該当銘柄を表示する。
- 検査期間、該当語、該当投稿日時、元の掲示板リンクを表示。未確認は該当なしと区別し、投稿原文は保存しない。
- 前営業日15:30 JSTから更新開始時刻までを対象とする。2026・2027年のJPX公式休業日カレンダーを使用し、対応年以外は更新を要求する。
- Cloudflare Browser Runで公式コメント検索結果と該当候補の株価ヘッダーだけを確認する。通常経路ではOpenAI APIを呼ばない（Lunaアダプターは保持するが自動フォールバックなし）。取得は利用許諾の範囲内に限定し、アクセス制限を回避しない。投稿原文の永久蓄積・再公開は行わない。
- Cloudflare Workers、D1、Browser Run。初期版は同期リクエスト。投稿数ランキング・100候補上限を廃止。検索語ごと最大8ページ、実行全体8分の保護上限があるため未取得範囲を明示する。Vercelは使用しない。
- 本人専用の認証付きアプリを初期対象とする。独立したログイン画面でアクセスキーをサーバー認証し、成功後にランキング画面を表示する。APIキー・個人データは公開リポジトリに含めない。

## Out of scope
センチメントスコア、チャート、ニュース/IR分析、株価予測、自動発注、常時監視、通知。

## Status
Keyword-first search via the official comment search UI. No per-stock model inference or stock-count cap. Search index coverage, emoji indexing, pagination, and actual live rendering are not yet verified. The ordinary path uses zero OpenAI calls; Browser Run may incur costs. See [deployment checklist](docs/deploy.md).

## Test
`node --test` (Node.js 22 or later).
