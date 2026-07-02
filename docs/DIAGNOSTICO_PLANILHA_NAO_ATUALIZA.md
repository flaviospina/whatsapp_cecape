# Diagnóstico: por que a planilha não estava atualizando (workflow v3.4)

Análise do workflow `WhatsApp IA CECAPE - Agente Master Google Sheets v3.4`
para explicar por que a aba `LOG_ATENDIMENTOS` não recebia as novas
solicitações — e como o CRM da v3.5 resolve isso de forma estrutural.

## Causa principal: o log era o ÚLTIMO passo do fluxo

Na v3.4, o único caminho que grava na planilha é:

```
WhatsApp - Enviar resposta → Restaurar dados → Preparar log → Google Sheets - Registrar log
```

Ou seja, **o registro só acontece se absolutamente tudo antes dele funcionar**:
extração da mensagem, leitura de contatos, gravação do contato, classificação
pela IA (OpenAI), leitura da base oficial, geração da resposta, envio pelo
WhatsApp. Quase todos esses nós estavam com `onError = stop` (padrão do n8n):
**qualquer falha em qualquer etapa aborta a execução inteira antes de chegar ao
log** — e a solicitação desaparece sem deixar rastro na planilha.

Falhas típicas que interrompiam o fluxo antes do registro:

| Etapa | Exemplos de falha |
|---|---|
| OpenAI (classificação, especialista, variação, Whisper, Vision) | limite de quota, timeout, erro 429/500 |
| Meta / WhatsApp Cloud API (baixar mídia, enviar resposta) | token expirado, mídia expirada, número inválido |
| Google Sheets (leituras intermediárias) | credencial OAuth expirada, limite de leituras |

## Causas secundárias

1. **Mensagens não-texto tinham ainda mais etapas antes do log.** Áudio, imagem
   e vídeo passam por obter URL da mídia → download → Whisper/Vision. Cada uma
   dessas chamadas podia falhar com `onError = stop`, sem qualquer registro.

2. **Credencial / mapeamento do node de append.** O node
   `Google Sheets - Registrar log` usa mapeamento `defineBelow` com colunas
   fixas. Se os cabeçalhos da aba forem renomeados ou a credencial
   (`Google Sheets account 2`) expirar, o append falha — e como é o último nó,
   a falha só aparece na lista de execuções do n8n, não na planilha.

3. **Sem chave única por mensagem.** Cada gravação era um `append` solto, sem
   `id` da mensagem. Não havia como saber quais solicitações chegaram e não
   foram respondidas — exatamente a informação de controle que faltava.

4. *(Bug anotado para a próxima rodada de correções — não afeta o log)*: em
   `Montar histórico da conversa`, a data `dd/mm/aaaa hh:mm:ss` salva no fuso
   de São Paulo é interpretada no fuso do servidor do n8n (geralmente UTC).
   Com isso a janela de 30 minutos do histórico fica deslocada em ~3h.

## Como a v3.5 (CRM) resolve

1. **Registro imediato na entrada.** Assim que a mensagem chega
   (`Extrair dados da mensagem`), uma linha é criada em `LOG_ATENDIMENTOS`
   com `id_mensagem` (ID único do WhatsApp), dados do remetente e status
   **`Recebida`** — antes de qualquer IA, mídia ou envio. Nenhuma solicitação
   se perde, mesmo que tudo depois falhe.

2. **Atualização da mesma linha na resposta.** Ao final do fluxo, a linha é
   localizada por `id_mensagem` e atualizada (appendOrUpdate) com resposta,
   categoria, agente, formato, timestamps, tempo de resposta e status
   **`Respondida`**.

3. **Captura de erros.** Os 13 nós críticos (mídia, OpenAI, envio WhatsApp)
   ganharam saída de erro (`continueErrorOutput`) ligada a um registrador que
   atualiza a linha para status **`Erro`**, informando o nó que falhou e o
   motivo.

4. **Resiliência dos próprios nós de CRM.** Os nós de gravação têm
   `retryOnFail` (3 tentativas) e `onError = continue`, para que um soluço do
   Google Sheets nunca derrube o atendimento.

Resultado prático: **toda mensagem vira uma linha na planilha no momento em que
chega**, e o status conta a história — `Recebida` (pendente), `Respondida` ou
`Erro`. O que antes "sumia" agora fica visível para acompanhamento da equipe.
