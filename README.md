# Solicitação de Manutenção – SMS Cambé

Portal da Secretaria Municipal de Saúde de Cambé (PR) para solicitações de
manutenção **predial** e de **equipamentos médicos** das unidades de saúde.
Produção: https://solicita-o-de-manuten-o-pr-os-sms-c.vercel.app/

## Fluxos

- **Nova Solicitação** (pública, sem login): formulário por unidade/setor ou
  equipamento, prioridade com SLA (Emergência 2h, Alta 24h, Normal 48h,
  Baixa 72h úteis) e protocolo automático `OS-ANO-NNNN` com QR Code.
  Os cards das frentes mostram só contagens de OS abertas
  (`GET /api/orders/public-summary`), sem lista. Avisos de duplicidade por
  sala só aparecem para staff logado (que tem a lista); para o público o
  formulário não exibe esses avisos.
- **Consultar Status** (pública, mínima): pelo protocolo, retorna apenas
  título, unidade/setor, frente/especialidade ou equipamento, prioridade,
  status, responsável técnico, datas, SLA e timeline sem e-mails. Nunca
  expõe solicitante/contato, supervisor local, descrição, notas de acesso,
  fabricante/modelo nem série/patrimônio. A impressão completa fica
  disponível logo após a abertura ou na área restrita.
- **Atualizar Status** (área restrita, equipe logada): triagem, execução,
  técnico responsável, dashboard/métricas e exportação. A lista completa de
  OS (`GET /api/orders`) exige token de staff.
- **C.I. de manutenção** (área restrita): Comunicação Interna com ficha de
  levantamento, campo ID E-Ciga e PDF A4. Não existe "limpar tudo":
  exclusões são individuais e lógicas.
- O PDF de cada OS/C.I. é enviado à pasta do Google Drive
  “PDFs – Solicitações de Manutenção – Saúde de Cambé” via conector
  Google Apps Script. PDF de OS pública exige protocolo existente e nome
  de arquivo contendo o protocolo; PDF de C.I. exige staff autenticado e
  número da C.I. Upload validado: `.pdf` sem caminho, base64 válido,
  magic `%PDF-` e no máximo 3 MB decodificado.
- PDFs (OS e C.I.) trazem “Prefeitura Municipal de Cambé ·
  CNPJ 75.732.057/0001-84”.

## Arquitetura

React 19 + TypeScript + Vite + Tailwind 4; **API única** na Vercel em
`api/[...path].ts` (todas as rotas `/api/*`, incluindo
`POST /api/drive/upload` via `lib/googleDrive.ts`); regras puras e
testáveis em `lib/domain.ts` (visão pública, validação de PDF, rate
limiter, exclusão lógica); Supabase (banco + login da equipe) como base
oficial; Apps Script apenas como conector de PDF para o Drive.

Não há mais servidor local legado (Express/`server.ts`) nem Firebase:
auditoria é server-side na tabela `maintenance_audit` do Supabase
(tolerante à tabela ausente). `npm run dev` sobe só o Vite — as rotas
`/api/*` só respondem no ambiente Vercel (ou `vercel dev`).

### Exclusão lógica e auditoria

OS e C.I. nunca são apagadas fisicamente: a exclusão grava
`deletedAt`/`deletedBy`/`deletionReason` no payload (OS também ganha
evento na timeline), some das listagens e da consulta pública (404), e
continua visível para staff na consulta por protocolo. C.I.s duplicadas
pelo mesmo número ao salvar uma nova versão são marcadas como excluídas
logicamente. O fallback antigo `CI-HIST-*` em `maintenance_orders` é
mantido só para leitura quando `maintenance_cis` não existe; escrita nova
prefere `maintenance_cis`, e exclusões são lógicas nos dois caminhos.

Ações auditadas em `maintenance_audit`: `order_created` (ator
`publico`), `order_progress`, `order_deleted`, `ci_saved`, `ci_deleted`,
`staff_added`, `staff_removed` e `pdf_uploaded`.

### Rate limit e numeração

`POST /api/orders` aceita 20/hora por IP e `POST /api/drive/upload`
30/hora por IP (primeiro IP de `x-forwarded-for`), com resposta 429 em
pt-BR. O limiter é em memória por instância serverless — contenção
básica contra abuso, não uma garantia global. A numeração do protocolo
tenta até 5 vezes recalculando o próximo número em caso de conflito de
chave única (corrida entre aberturas simultâneas); protocolos excluídos
logicamente nunca são reusados.

### Migration manual

`supabase/migrations/20261213_fase2_schema_e_auditoria.sql` deve ser
rodada **manualmente** no SQL Editor do Supabase. É idempotente e não
destrutiva (não apaga nem altera dados): garante as tabelas
`maintenance_orders`, `maintenance_cis`, `maintenance_staff` e
`maintenance_audit`, índices e RLS ligado sem policies públicas (a API
usa a service role, que ignora RLS).

## Variáveis de ambiente (só nomes; valores na Vercel)

`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`,
`SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `MASTER_ADMIN_EMAIL`,
`GOOGLE_DRIVE_WEBHOOK_URL`, `GOOGLE_DRIVE_FOLDER_ID`,
`GOOGLE_DRIVE_FOLDER_NAME`. Veja `.env.example`.

## Como rodar

```bash
npm install
npm run dev                  # Vite (frontend; /api só na Vercel/vercel dev)
npm run typecheck            # tsc --noEmit
npm test                     # testes das regras puras (lib/domain.ts)
npm run build                # build de produção
npm run check:no-real-data   # garante que nenhum dado real entrou no repo
```

## Regras do repositório

- Repositório **privado**.
- **Dados reais nunca entram no Git**: nada de OS, equipe, planilhas, PDFs
  ou capturas com dados de solicitantes. A base oficial é o Supabase.
- Segredos só em variáveis de ambiente — nunca no código.
- Entregas vão em branch + PR e, com o CI verde (`typecheck`, `test`, `build` e `check:no-real-data`), o merge para `main` é feito automaticamente conforme autorizado pelo responsável.
