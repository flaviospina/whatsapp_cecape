# WhatsApp IA CECAPE

Atendimento automatizado via WhatsApp (n8n + OpenAI + Google Sheets) do
CECAPE, com CRM de controle de mensagens recebidas e respondidas.

## Estrutura do repositório

| Caminho | Conteúdo |
|---|---|
| `workflows/WhatsApp_IA_CECAPE_Agente_Master_Google_Sheets_v3_5_CRM.json` | Workflow n8n atual (v3.5) com CRM/LOG integrado |
| `workflows/originais/…_v3_4.json` | Versão anterior (v3.4), mantida para referência/diff |
| `scripts/setup_crm_planilha.gs` | Apps Script que prepara a planilha (colunas do CRM + dashboard) |
| `docs/CRM_PLANILHA.md` | Estrutura do CRM, instalação e operação no dia a dia |
| `docs/DIAGNOSTICO_PLANILHA_NAO_ATUALIZA.md` | Diagnóstico do problema de log da v3.4 |

## O CRM em uma frase

Toda mensagem vira **imediatamente** uma linha na aba `LOG_ATENDIMENTOS`
(status `Recebida`) e a mesma linha é atualizada quando a resposta é enviada
(`Respondida`) ou quando algo falha (`Erro`) — nada mais se perde por falhas
no meio do fluxo.

## Instalação rápida

1. Execute `scripts/setup_crm_planilha.gs` na planilha do atendimento
   (Extensões → Apps Script → função `setupCRM`).
2. Importe o workflow v3.5 no n8n e confira as credenciais dos nós
   `CRM - *`.
3. Desative a v3.4 e ative a v3.5.

Detalhes em [`docs/CRM_PLANILHA.md`](docs/CRM_PLANILHA.md).
