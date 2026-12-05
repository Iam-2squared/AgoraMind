# AgoraMind

Yahoo!ファイナンス掲示板の前営業日大引け以降に「スト高」「ストップ高」「S高」「🚀」のいずれかを含む投稿が1件でもある日本株を探す専用アプリ。

## V1 scope
- ユーザーが手動で開始する必要な時に開始する単発分析（同時実行禁止、開始間隔60秒）。寄り付き前の利用を推奨するが、開始時刻による制限は設けない。常時巡回・Cronによる自動収集は行わない。
- 株価・銘柄種別の個別確認は行わない。100円以下の除外を廃止し、検索結果の掲示板単位で集計する。日本株以外の掲示板が混ざる可能性がある。
- 掲示板全体の公式コメント検索を検索語ごとに利用し、本文の完全一致部分文字列と日時を通常コードで照合。銘柄ごとに重複を除去する。該当投稿番号で重複を排除し、取得済み該当投稿数の降順に表示する。S高のみ検索し、取得済み本文は大文字・全角半角を正規化する。
- 検査期間、該当語、該当投稿日時、元の掲示板リンクを表示。未確認は該当なしと区別し、投稿原文は保存しない。
- 前営業日15:30 JSTから更新開始時刻までを対象とする。2026・2027年のJPX公式休業日カレンダーを使用し、対応年以外は更新を要求する。
- Cloudflare Browser Runで公式コメント検索結果のみを確認する。検索語の取得終了と同時にランキングを確定する。通常経路ではOpenAI APIを呼ばない（Lunaアダプターは保持するが自動フォールバックなし）。取得は利用許諾の範囲内に限定し、アクセス制限を回避しない。投稿原文の永久蓄積・再公開は行わない。
- Cloudflare Workers、D1、Browser Run。手動開始した検査を最大3ページ単位の独立したWorkerリクエストに分割。Browser Runセッションを再利用し、検索カーソルと候補をD1に保存する。同時進行をCASで排除し、スマホの休止時は保存済み位置から再開ボタンで継続する。中断時も取得済みのランキングを表示する。候補銘柄数の固定上限なし。検索語ごと最大16ページ、実処理時間8分の保護上限があるため未取得範囲を明示する。Vercelは使用しない。
- 6桁のログインコードをCloudflare Secret LOGIN_CODEで設定する。セッションはHttpOnly/Secure/SameSite CookieとD1で管理し、365日・利用時自動延長。全体で15分に5回の認証試行上限。1日1回制限は廃止し、同時実行は禁止する。最新結果は日単位で置換する。

## Out of scope
センチメントスコア、チャート、ニュース/IR分析、株価予測、自動発注、常時監視、通知。

## Status
Keyword-first search via the official comment search UI. No per-stock model inference or stock-count cap. Search index coverage, emoji indexing, pagination, and actual live rendering are not yet verified. The ordinary path uses zero OpenAI calls; Browser Run may incur costs. See [deployment checklist](docs/deploy.md).

## Test
`node --test` (Node.js 22 or later).
