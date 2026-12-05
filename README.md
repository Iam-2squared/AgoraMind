# AgoraMind

Yahoo!ファイナンス掲示板の前営業日大引け以降に「スト高」「ストップ高」「S高」（Ｓ高・s高も含む）「ロケット」「🚀」のいずれかを含む投稿が1件でもある日本株を探す専用アプリ。

## V1 scope
- ユーザーが手動で開始する1日1回（JST）の単発分析。寄り付き前の利用を推奨するが、開始時刻による制限は設けない。常時巡回・Cronによる自動収集は行わない。
- 超低位株を分析前に除外。暫定条件は最新確認済み株価が100円以下、または株価が未確認・不正な銘柄。閾値は設定可能。
- 該当投稿を1件確認した時点でその銘柄の検査を終了する。投稿数・頻度によるランキングは行わず、銘柄コード順に該当銘柄を表示する。
- 検査期間、該当語、該当投稿日時、元の掲示板リンクを表示。未確認は該当なしと区別し、投稿原文は保存しない。
- 前営業日15:30 JSTから更新開始時刻までを対象とする。2026・2027年のJPX公式休業日カレンダーを使用し、対応年以外は更新を要求する。
- OpenAI Responses API / Computer Use と Cloudflare Browser Run を接続する構想。取得は利用許諾の範囲内に限定し、アクセス制限を回避しない。投稿原文の永久蓄積・再公開は行わない。
- Cloudflare Workers、D1、Browser Run。初期版は同期リクエスト。掲示板投稿数ランキングの2ページ（最大100候補）を対象に、取得失敗・未検査の件数を区別する。Vercelは使用しない。
- 本人専用の認証付きアプリを初期対象とする。独立したログイン画面でアクセスキーをサーバー認証し、成功後にランキング画面を表示する。APIキー・個人データは公開リポジトリに含めない。

## Out of scope
センチメントスコア、チャート、ニュース/IR分析、株価予測、自動発注、常時監視、通知。

## Status
MVP: binary keyword detection, screening, read-only Computer Use adapter, D1 daily run control and minimal matching-stock UI are implemented in source. The live scan is designed to collect up to 100 candidates from the first two daily board-activity ranking pages, excluding low-priced and unverified-price stocks. Coverage is sampled; not every stock or post is guaranteed. Expanded scan has not yet been verified live. See [deployment checklist](docs/deploy.md).

## Test
`node --test` (Node.js 22 or later).
