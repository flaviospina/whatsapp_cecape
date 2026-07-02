# CRM de Atendimento WhatsApp CECAPE — Estrutura e Operação

CRM em Google Sheets alimentado pelo workflow n8n
`WhatsApp_IA_CECAPE_Agente_Master_Google_Sheets_v3_5_CRM.json`. Registra
**todas** as mensagens recebidas e respondidas, com rastreabilidade completa
para controle e auditoria (LOGs).

## Instalação (ordem importa)

1. **Prepare a planilha** (a mesma já usada pelo workflow, ID
   `1NDC8stBwdhc0yUNZNWNiEKHTrDEq5chQqIRP0WAc2RQ`):
   - Abra a planilha → Extensões → Apps Script;
   - Cole o conteúdo de [`scripts/setup_crm_planilha.gs`](../scripts/setup_crm_planilha.gs);
   - Execute a função `setupCRM()` e autorize.
   - O script **não apaga nada**: adiciona as colunas novas à direita das
     existentes em `LOG_ATENDIMENTOS`, garante a aba `CONTATOS` e cria o
     `DASHBOARD_CRM`.
2. **Importe o workflow v3.5** no n8n
   ([`workflows/WhatsApp_IA_CECAPE_Agente_Master_Google_Sheets_v3_5_CRM.json`](../workflows/WhatsApp_IA_CECAPE_Agente_Master_Google_Sheets_v3_5_CRM.json)).
3. Abra os nós de Google Sheets novos (`CRM - Registrar mensagem recebida`,
   `CRM - Atualizar registro (respondida)`, `CRM - Registrar erro`) e confirme
   a credencial Google. Se o mapeamento de colunas não aparecer, reabra o node
   após executar o `setupCRM()`.
4. Desative o workflow v3.4 e ative o v3.5 (mesmos webhooks).

## Ciclo de vida de cada mensagem

```
mensagem chega ──► linha criada    status: Recebida       (imediato, antes de tudo)
                       │
        resposta enviada ─────────► status: Respondida    (mesma linha, via id_mensagem)
                       │
        falha em nó crítico ──────► status: Erro           (mesma linha + nó e motivo)
```

## Aba LOG_ATENDIMENTOS (o coração do CRM)

Uma linha por mensagem recebida, identificada por `id_mensagem`.

| Coluna | Preenchida em | Conteúdo |
|---|---|---|
| `id_mensagem` | entrada | ID único da mensagem no WhatsApp (chave do registro) |
| `timestamp_recebida` | entrada | Momento da chegada (ISO 8601, UTC) |
| `data_hora` | entrada/atualização | Data/hora legível (fuso de São Paulo) |
| `numero_usuario` | entrada | Telefone do usuário (somente dígitos) |
| `nome_usuario` | entrada/atualização | Nome do perfil WhatsApp ou nome salvo em CONTATOS |
| `formato_recebido` | entrada | texto, áudio, imagem, vídeo, botão, interativo |
| `mensagem_recebida` | entrada/atualização | Texto da mensagem (áudio/imagem: atualizado com a transcrição/descrição) |
| `categoria_identificada` | resposta | Categoria atribuída pelo Agente Master |
| `agente_acionado` | resposta | Agente especialista que respondeu |
| `resposta_enviada` | resposta | Texto enviado ao usuário |
| `formato_resposta` | resposta | texto, áudio ou "texto (fallback TTS)" |
| `timestamp_resposta` | resposta | Momento do envio (ISO 8601, UTC) |
| `tempo_resposta_segundos` | resposta | Tempo entre chegada e resposta |
| `status` | sempre | `Recebida` → `Respondida` \| `Erro` |
| `erro` | erro/resposta | Nó que falhou + motivo; ou aviso de links removidos |
| `encaminhamento_humano` | resposta | `Sim` quando a IA pediu atendimento humano |

### Como operar no dia a dia

- **Filtro `status = Recebida`**: solicitações que chegaram e ainda não foram
  respondidas (fluxo em andamento ou interrompido). Se uma linha ficar assim
  por mais de alguns minutos, a execução falhou sem nem chegar a um nó com
  captura de erro — verifique em *Executions* no n8n.
- **Filtro `status = Erro`**: a coluna `erro` diz qual nó falhou
  (ex.: `[WhatsApp - Enviar resposta] ...token...`). Responda o usuário
  manualmente e corrija a causa.
- **Filtro `encaminhamento_humano = Sim`**: usuários aguardando a equipe.
- **DASHBOARD_CRM**: totais, pendências, erros, contatos únicos, tempo médio
  de resposta, mensagens de hoje e top categorias — tudo automático.

## Aba CONTATOS

Mantida pelo workflow (uma linha por número): `numero`, `nome`,
`primeiro_contato`, `ultima_interacao`, `apresentado`.

## Aba DASHBOARD_CRM

Gerada pelo `setupCRM()`. Fórmulas apontam para `LOG_ATENDIMENTOS` e se
atualizam sozinhas. Rode `setupCRM()` novamente se quiser recriá-la
(pode ser reexecutado quantas vezes precisar).

## Garantias de registro (o que mudou em relação à v3.4)

- O registro de entrada acontece **antes** de qualquer chamada de IA, download
  de mídia ou envio — é o primeiro ramo executado após a extração dos dados.
- Os nós de gravação do CRM têm 3 tentativas automáticas (`retryOnFail`) e não
  interrompem o atendimento se o Google Sheets falhar (`onError: continue`).
- 13 nós críticos (mídia, OpenAI, envios WhatsApp) têm a saída de erro ligada
  ao registrador de erros do CRM.
- O histórico de conversa (memória de 30 min) passou a ignorar a linha da
  própria mensagem em processamento e linhas sem resposta, para não contaminar
  o contexto enviado à IA.

## Observações

- Registros antigos da v3.4 continuam válidos: as colunas antigas foram
  preservadas (o dashboard conta `Respondid*`, cobrindo "Respondido" antigo e
  "Respondida" novo). Linhas antigas apenas não têm `id_mensagem`.
- A deduplicação de webhooks da Meta (reentregas) já existia na extração e
  também protege o CRM: reentregas não criam linhas duplicadas, e o
  `appendOrUpdate` por `id_mensagem` é idempotente.
