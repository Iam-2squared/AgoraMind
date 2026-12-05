# AgoraMind

Yahoo!ファイナンス掲示板の「スト高」「ストップ高」「🚀」を含む投稿が多い日本株を探す専用アプリ。

## V1 scope
- ユーザーが寄り付き前に開始する1日1回（JST）の単発分析。常時巡回・Cronによる自動収集は行わない。
- 超低位株を分析前に除外。暫定条件は最新確認済み株価が100円以下、または株価が未確認・不正な銘柄。閾値は設定可能。
- 取得可能な投稿のうち「スト高」「ストップ高」「🚀」のいずれかを含む投稿数を集計し、銘柄別に降順表示する。同一投稿IDは重複集計しない。1投稿に複数の該当語があっても1件とする。
- 集計対象の期間、確認できた投稿数、該当投稿数、元の掲示板へのリンクを表示する。未取得を0件として扱わない。キーワードの出現は株価上昇やストップ高の保証ではない。
- 初期の集計期間案は分析開始前24時間。取得範囲が不完全な場合はその旨を表示する。
- OpenAI Responses API / Computer Use と Cloudflare Browser Run を接続する構想。取得は利用許諾の範囲内に限定し、アクセス制限を回避しない。投稿原文の永久蓄積・再公開は行わない。
- Cloudflare Workers + Static Assets、必要に応じて Workflows、D1。Vercelは使用しない。
- 本人専用の認証付きアプリを初期対象とする。APIキー・個人データは公開リポジトリに含めない。

## Out of scope
センチメントスコア、チャート、ニュース/IR分析、株価予測、自動発注、常時監視、通知。

## Status
Phase 1: specification / screening foundation. Live data access, OpenAI integration, and Cloudflare deployment are not yet implemented.

## Test
`node --test` (Node.js 22 or later).
