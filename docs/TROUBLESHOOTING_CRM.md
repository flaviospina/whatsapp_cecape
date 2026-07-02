# Troubleshooting: "LOG_ATENDIMENTOS não atualiza"

Roteiro de diagnóstico quando os testes não aparecem na planilha.
A fonte da verdade é sempre o menu **Executions** do n8n.

## Passo 0 — Duas perguntas que dividem o problema

1. **O bot respondeu aos testes no WhatsApp?**
2. **Apareceram execuções novas em "Executions" no n8n? Em qual workflow?**

| Bot respondeu? | Execuções aparecem? | Diagnóstico |
|---|---|---|
| Sim | Sim, no v3.5.x | Falha só na gravação do Sheets → veja o Passo 2 |
| Sim | Sim, mas no **v3.4** | Os testes caíram no workflow antigo → veja o Passo 1 |
| Não | Sim (com erro vermelho) | Abra a execução: o nó vermelho diz a causa |
| Não | Não | Webhook não está chegando ao n8n → veja o Passo 3 |

## Passo 1 — Conflito de versões (causa mais comum)

O v3.4 e o v3.5.x usam o **mesmo path de webhook** (`whatsapp-cecape-prod`).
O n8n entrega cada chamada a apenas UM workflow ativo — se o v3.4 continuar
ativo, ele "rouba" as mensagens e o v3.5.x nunca executa (ou o n8n nem deixa
ativar o segundo, com erro de path duplicado).

**Correção:** deixe apenas UM workflow ativo:
1. Abra o v3.4 → desative (toggle no canto superior direito). Se preferir,
   exclua ou renomeie para deixar claro que está aposentado.
2. Abra o v3.5.1 → ative. Não pode aparecer nenhum aviso de webhook duplicado.
3. Envie um teste e confirme que a execução aparece **no v3.5.1**.

## Passo 2 — Execução roda, mas a planilha não grava

Abra a última execução no n8n e olhe os nós `CRM - *`:

1. **Erro "coluna não encontrada" / "Column id_mensagem..."** → o
   `setupCRM()` não foi executado na planilha. Rode
   `scripts/setup_crm_planilha.gs` (Extensões → Apps Script → `setupCRM`)
   e confira que a aba `LOG_ATENDIMENTOS` ganhou a coluna `id_mensagem`.
2. **Erro 401/403 do Google** → credencial `Google Sheets account 2`
   expirada. Abra Credentials no n8n e reconecte a conta Google.
3. **Nó verde, mas nada na planilha** → você está olhando a planilha certa?
   O workflow grava no documento de ID
   `1NDC8stBwdhc0yUNZNWNiEKHTrDEq5chQqIRP0WAc2RQ`. Abra esse ID no navegador
   (`https://docs.google.com/spreadsheets/d/<ID>`) e confira se é a mesma
   planilha que você acompanha.
4. Depois de importar, abra cada nó `CRM - *` uma vez e confirme que a
   credencial Google está selecionada (import em outra instância do n8n
   perde a referência de credencial).

> A partir do v3.5.1, os casos 1 e 2 **deixam de ser silenciosos**: quando a
> gravação falha (mesmo após 3 tentativas), o administrador recebe no
> WhatsApp o erro exato retornado pelo Google Sheets.

## Passo 3 — Nenhuma execução aparece no n8n

O problema está antes do n8n:

1. O workflow ativo tem o webhook de **produção** registrado? (workflow
   precisa estar **Active**, não em modo de teste "Listen for test event").
2. No painel da Meta (App do WhatsApp → Configuration → Webhooks), o
   callback URL aponta para `https://SEU-N8N/webhook/whatsapp-cecape-prod`
   e o campo `messages` está inscrito (subscribed)?
3. O token de verificação da Meta confere com o usado no `Validar GET Meta`?
4. Teste manual: envie um POST de teste para o URL do webhook e veja se a
   execução aparece.

## Checklist de instalação completa (ordem correta)

- [ ] `setupCRM()` executado na planilha (aba LOG_ATENDIMENTOS tem
      `id_mensagem`, `status`, etc.; DASHBOARD_CRM existe)
- [ ] Workflow v3.5.1 importado no n8n
- [ ] Credenciais conferidas nos nós `CRM - *` (Google) e nos nós WhatsApp
- [ ] v3.4 (e qualquer cópia anterior do v3.5) **desativado/excluído**
- [ ] v3.5.1 ativado, sem aviso de webhook duplicado
- [ ] Teste de texto → linha aparece com status `Recebida` e vira
      `Respondida` após a resposta
