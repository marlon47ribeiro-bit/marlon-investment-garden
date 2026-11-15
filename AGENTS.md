<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Store daily earnings in an immutable, per-investment/per-date ledger; authenticated database functions enforce admin credits, trial limits and withdrawal eligibility to prevent client bypasses.
- Earnings deltas are immutable, admin-only and owner-locked; reject self/overdrafts, include in balances, show wallet originals/reasons/dates, and use a searchable correction tab.
- Free-plan activation uses an internal profile-insert trigger and per-user unique index; grant missing benefits through trusted data operations, never renew existing ones, and keep paid applications outside this path.
- Compute spendable earnings only after investment cycle release, separately from principal redemptions, so the same funds cannot be deducted twice.
- Plan purchases use an in-page dialog on the public plans route with inline sign-in and existing authenticated investment functions, so checkout stays on the catalog without bypassing authorization.
- Referral spins are awarded by database triggers once per referred user, consumed idempotently under an owner lock, and included in withdrawal accounting only after their server-generated prize is persisted, preventing client-created credit and double spending.
- Provision administrator roles explicitly through trusted operations in public.user_roles, never from signup email or editable identity fields; this prevents mailbox claims and auto-confirm settings from granting privileges.
- Paid-plan checks use investment RLS; role lookup is self/trusted-service only. Check-in updates allow only irreversible payment marking for other customers, never credit or owner edits; earnings reject self-credits.
- Clear query data on session identity transitions and calculate withdrawal balances atomically through the owner-bound database function used by withdrawals; this avoids cross-account data and incomplete-history balances.
- Withdrawal banner RPCs return own records to customers, all to admins, with only codes/net amounts/payment times; use America/Sao_Paulo and keep table permissions private.
- Paid withdrawal transitions send data-free private per-user realtime doorbells; clients re-fetch the narrow banner RPC and keep periodic refresh as a reconnect fallback.
- Investment banner RPCs return own confirmed paid records to customers, all to admins, with codes/principal/purchase times; use America/Sao_Paulo and private data-free doorbells with periodic fallback, keeping RLS private.
- Collective summaries hide small/current-week cohorts; chat uses authenticated rate-limited RPCs, coded senders and private doorbells to protect account data.
- Administrator lifecycle grouping uses confirmed_at plus the catalog duration for presentation only; expired plans remain accessible for historical earnings without changing database status or withdrawal eligibility.
- Per-plan administrator pages share the existing authorized investment functions and earnings form with a plan filter, keeping permissions and financial operations unchanged.
- Keep administrator earnings, plan catalog and account/ban management in separate tab views, reusing existing authorized actions so organization changes do not change permissions or accounting.
- Enforce the withdrawal time window with a database BEFORE INSERT trigger using clock_timestamp for all withdrawal paths; UI guards are supplementary and times display in America/Sao_Paulo.
- Keep flexible-amount catalog variants on separate plan identifiers from fixed-price plans, with matching database purchase and earnings limits, to preserve existing investment history and authorization.
- Snapshot contract duration, displayed annual-rate basis and plan name at database insertion; reject later principal/term changes and use snapshots for earnings eligibility, wallet history and lifecycle grouping so catalog edits are not retroactive.
- Calculate the shared launch-age counter after hydration from a fixed timezone-qualified launch timestamp; describe elapsed age rather than claiming monitored uptime.
- Store withdrawal receipts in private storage with admin-only paid-withdrawal uploads and owner-scoped reads; omit a separate cover, place branding in a header outside each bank page, embed the exact original file as a PDF attachment, and serve the same PDF through short-lived signed links for viewing and downloading so branding never covers bank data.
- Reuse reads briefly across navigation and avoid focus-triggered refetch storms; identity transitions still clear all query data and financial mutations invalidate affected reads, while PDF generation loads only when an administrator uploads a receipt to reduce customer startup work.
- Administrator account and correction views share the role-checked balance RPC and cache matching withdrawal accounting; private doorbells and periodic refresh cover updates and releases without per-customer requests or public financial data.
- Recover forgotten passwords from the sign-in page through an e-mail link that lands on the public new-password route, which only accepts a recovery session and updates the password without the current one; always build the redirect from the current origin so preview, published and custom-domain hosts all work.
- Ban accounts through role-checked server actions plus database deny policies and guards for existing JWTs; cancellation uses separate immutable metadata, blocks new earnings/redemptions, and leaves contract status and all recorded financial values untouched to preserve accounting history.
- Wallet and withdrawal notices share an explicit timezone-qualified expiry and client clock with a deadline timer and focus resync, so special notices disappear without navigation.
- Special-day withdrawal eligibility is owner-bound and checked in both withdrawal RPCs and the insertion trigger; match purchase and confirmation dates on the same paid, uncancelled investment without changing normal accounting or cycle release rules.
- In-app expiry notices use owner-scoped contract snapshots and durable private acknowledgements; client clocks reveal due notices without changing financial status or requiring scheduled financial writes.
