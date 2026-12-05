# AgoraMind

Yahoo!ファイナンス掲示板の「スト高」「ストップ高」「🚀」を含む投稿が多い日本株を探す専用アプリ。

## V1 scope
- ユーザーが手動で開始する1日1回（JST）の単発分析。寄り付き前の利用を推奨するが、開始時刻による制限は設けない。常時巡回・Cronによる自動収集は行わない。
- 超低位株を分析前に除外。暫定条件は最新確認済み株価が100円以下、または株価が未確認・不正な銘柄。閾値は設定可能。
- 取得可能な投稿のうち「スト高」「ストップ高」「🚀」のいずれかを含む投稿数を集計し、銘柄別に降順表示する。同一投稿IDは重複集計しない。1投稿に複数の該当語があっても1件とする。
- 集計対象の期間、確認できた投稿数、該当投稿数、元の掲示板へのリンクを表示する。未取得を0件として扱わない。キーワードの出現は株価上昇やストップ高の保証ではない。
- 初期の集計期間案は分析開始前24時間。取得範囲が不完全な場合はその旨を表示する。
- OpenAI Responses API / Computer Use と Cloudflare Browser Run を接続する構想。取得は利用許諾の範囲内に限定し、アクセス制限を回避しない。投稿原文の永久蓄積・再公開は行わない。
- Cloudflare Workers、D1、Browser Run。初期版は同期リクエスト。掲示板投稿数ランキングの2ページ（最大100候補）を対象に、取得失敗・未検査の件数を区別する。Vercelは使用しない。
- 本人専用の認証付きアプリを初期対象とする。独立したログイン画面でアクセスキーをサーバー認証し、成功後にランキング画面を表示する。APIキー・個人データは公開リポジトリに含めない。

## Out of scope
センチメントスコア、チャート、ニュース/IR分析、株価予測、自動発注、常時監視、通知。

## Status
MVP: keyword counting, screening, read-only Computer Use adapter, D1 daily run control and minimal ranking UI are implemented in source. The live scan is designed to collect up to 100 candidates from the first two daily board-activity ranking pages, excluding low-priced and unverified-price stocks. Coverage is sampled; not every stock or post is guaranteed. Expanded scan has not yet been verified live. See [deployment checklist](docs/deploy.md).

## Test
`node --test` (Node.js 22 or later).
