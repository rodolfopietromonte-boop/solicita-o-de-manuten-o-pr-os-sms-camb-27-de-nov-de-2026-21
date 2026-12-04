# Conector de C.I. para Google Drive

`Code.gs` é uma implementação completa do endpoint que recebe o formato usado pelo sistema (`fileName`, `pdfBase64`, `folderName`, `numeroCI` e `proprioPublico`), cria a pasta se necessário e grava o PDF no Drive da conta que autorizar o script.

## Publicar ou atualizar o Apps Script

1. Abra o projeto do Apps Script associado ao endereço atual.
2. Substitua o conteúdo de `Code.gs` pelo arquivo deste diretório.
3. Em **Implantar → Gerenciar implantações**, edite a implantação Web App e selecione **Nova versão**. Editar a implantação existente preserva o endereço `/exec`.
4. Configure **Executar como: Eu** e **Quem pode acessar: Qualquer pessoa**. Autorize o acesso ao Google Drive usando `rodolfopietromonte@gmail.com`.
5. Abra o endereço `/exec` no navegador. O teste deve responder JSON com `ok: true` e `service: "CI Google Drive connector"`.
6. Gere uma nova C.I. O sistema enviará o PDF por `POST`; a resposta inclui `fileId`, `webViewLink` e `folderId`.

O endpoint público deve ser publicado somente se o servidor da aplicação continuar exigindo autenticação da equipe antes de encaminhar os documentos. `doPost` valida os campos e limita arquivos a 18 MB.

## Importante sobre HTTP 500

Um HTTP 500 exibido ao salvar a C.I. no servidor acontece antes de a aplicação confirmar a chamada ao Apps Script. Portanto, substituir o script, sozinho, não resolve um erro na rota `/api/cis`. Verifique a resposta detalhada da API e os logs da função do servidor; a tabela `public.ci_documents` e o segredo `SUPABASE_SERVICE_ROLE_KEY` precisam estar no mesmo projeto Supabase configurado no ambiente publicado.

Não compartilhe tokens, chaves de serviço ou outros segredos nos logs ou em capturas de tela.
