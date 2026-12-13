# Solicitação de Manutenção – SMS Cambé

Portal da Secretaria Municipal de Saúde de Cambé (PR) para solicitações de
manutenção **predial** e de **equipamentos médicos** das unidades de saúde.
Produção: https://solicita-o-de-manuten-o-pr-os-sms-c.vercel.app/

## Fluxos

- **Nova Solicitação** (pública, sem login): formulário por unidade/setor ou
  equipamento, prioridade com SLA (Emergência 2h, Alta 24h, Normal 48h,
  Baixa 72h úteis) e protocolo automático `OS-ANO-NNNN` com QR Code.
- **Consultar Status** (pública): acompanhamento pelo protocolo.
- **Atualizar Status** (área restrita, equipe logada): triagem, execução,
  técnico responsável, dashboard/métricas e exportação.
- **C.I. de manutenção** (área restrita): Comunicação Interna com ficha de
  levantamento, campo ID E-Ciga e PDF A4.
- O PDF de cada OS/C.I. é enviado à pasta do Google Drive
  “PDFs – Solicitações de Manutenção – Saúde de Cambé” via conector
  Google Apps Script.

## Stack

React 19 + TypeScript + Vite + Tailwind 4; rotas de API na Vercel (`api/`);
Supabase (banco + login da equipe) como base oficial; Apps Script apenas
como conector de PDF para o Drive. `server.ts` é o servidor local legado
(Express + JSON em `data/`, ignorado pelo Git) — não é o caminho de produção.

## Variáveis de ambiente (só nomes; valores na Vercel)

`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`,
`SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `MASTER_ADMIN_EMAIL`,
`GOOGLE_DRIVE_WEBHOOK_URL`, `GOOGLE_DRIVE_FOLDER_ID`,
`GOOGLE_DRIVE_FOLDER_NAME`. Veja `.env.example`.

## Como rodar

```bash
npm install
npm run dev        # servidor local legado + Vite
npm run typecheck  # tsc --noEmit
npm test           # testes das regras puras (lib/domain.ts)
npm run build      # build de produção
```

## Regras do repositório

- Repositório **privado**.
- **Dados reais nunca entram no Git**: nada de OS, equipe, planilhas, PDFs
  ou capturas com dados de solicitantes. A base oficial é o Supabase.
- Segredos só em variáveis de ambiente — nunca no código.
- Merge é decisão do responsável; entregas vão em branch + PR com CI verde.
