# AgoraMind

Yahoo!ファイナンス掲示板に特化した、寄り付き前の単発AI分析アプリ。

## V1 requirements
- 日本株を対象に、ユーザーが寄り付き前に開始する1日1回（JST）の一括分析。常時巡回・Cronによる自動収集は行わない。
- 超低位株を分析前に除外。暫定条件は最新確認済み株価が100円以下、または株価が未確認・不正な銘柄。閾値は設定可能とする。
- 投稿の強気・弱気、注目度、材料、根拠と不確実性を分析する。投稿内容と確認済み事実を区別する。
- OpenAI Responses API / Computer Use と Cloudflare Browser Run を接続する構想。取得は利用許諾の範囲内に限定し、アクセス制限を回避しない。投稿原文の永久蓄積・再公開は行わない。
- Cloudflare Workers + Static Assets、Workflows、D1 を候補とする。Vercelは使用しない。
- 本人専用の認証付きアプリを初期対象とし、APIキー・個人データは公開リポジトリに含めない。自動発注は行わない。

## Status
Phase 1: specification / screening foundation. Live data access, OpenAI integration, and Cloudflare deployment are not yet implemented.

## Test
`node --test` (Node.js 22 or later).
