# Recreate Marlon Invest

Rebuild the live site marloninvest.lovable.app in this project, in Portuguese, with the same pages, text, plans and look (gold coins on green marble, dark green and gold tones).

## Pages

- **Home (/)** - hero "Comece a investir a partir de R$ 20.", min R$ 20 / max R$ 550 / Pix stats, "Três passos para começar", featured plans, risk notice.
- **Planos (/planos)** - the 6 plans with category filter (Todos, Pós-fixado, Prazo fixo, Imobiliário, Multimercado, Ações):
  - Pós-fixado 9,50% a.a., R$ 20-550
  - Prazo Fixo 10,00% a.a., R$ 50-550
  - Imobiliário 9,00% a.a., R$ 100-500
  - Multimercado 11,00% a.a., R$ 30-450
  - Renda Imobiliária 10,50% a.a., R$ 20-400
  - Ações 13,00% a.a., R$ 25-550
  - All 30 days liquidity, risk label, "Ilustrativo, não garantido".
- **Riscos (/riscos)** - the 7 numbered risk sections.
- **Entrar / Cadastro (/auth)** - email + password and Google sign-in, `?modo=cadastro` opens sign-up.
- **Carteira (signed-in)** - choose plan and amount, see Pix QR code to pay, list of my investments with status (aguardando confirmação / ativo) and illustrative simulated earnings.
- **Admin (signed-in, admin only)** - list pending Pix payments and confirm or reject them by hand.

## Backend (Lovable Cloud)

- Accounts with email and Google.
- Investments saved per user: plan, amount, status, date.
- Admin role to confirm payments.
- Amount limits checked on the server per plan.

## Open items for you

- Pix key / QR code: I'll use a placeholder until you give me your real Pix key.
- Which email should be the admin account.

## Technical details

- Plans defined in a shared module; per-plan min/max enforced in a server function and covered by a small test.
- Tables: `investments` (RLS: owner reads/inserts own; admins update), `user_roles` with `has_role` function.
- Hero image regenerated (gold coins on green marble); distinct serif display font + sans body, green/gold oklch tokens.
- Routes: index, planos, riscos, auth, _authenticated/carteira, _authenticated/admin, each with its own head() metadata.
