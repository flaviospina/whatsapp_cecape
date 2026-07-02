/**
 * Setup do CRM de atendimento WhatsApp CECAPE (workflow v3.5).
 *
 * O que este script faz (sem apagar nenhum dado existente):
 *  1. Garante a aba LOG_ATENDIMENTOS com TODAS as colunas do CRM
 *     (as colunas novas são adicionadas à direita das existentes).
 *  2. Garante a aba CONTATOS com as colunas usadas pelo workflow.
 *  3. Cria/atualiza a aba DASHBOARD_CRM com indicadores automáticos.
 *  4. Congela a linha de cabeçalho e aplica formatação básica.
 *
 * Como usar:
 *  1. Abra a planilha do atendimento (a mesma configurada no workflow).
 *  2. Menu Extensões > Apps Script.
 *  3. Cole este arquivo, salve e execute a função setupCRM().
 *  4. Autorize quando solicitado e confira o log de execução.
 */

var ABA_LOG = 'LOG_ATENDIMENTOS';
var ABA_CONTATOS = 'CONTATOS';
var ABA_DASHBOARD = 'DASHBOARD_CRM';

var COLUNAS_LOG = [
  'id_mensagem',            // ID único da mensagem do WhatsApp (chave do CRM)
  'timestamp_recebida',     // ISO 8601 - momento em que a mensagem chegou
  'data_hora',              // dd/mm/aaaa, hh:mm:ss (America/Sao_Paulo)
  'numero_usuario',
  'nome_usuario',
  'formato_recebido',       // texto | áudio | imagem | vídeo | botão | interativo
  'mensagem_recebida',
  'categoria_identificada',
  'agente_acionado',
  'resposta_enviada',
  'formato_resposta',       // texto | áudio | texto (fallback TTS)
  'timestamp_resposta',     // ISO 8601 - momento do envio da resposta
  'tempo_resposta_segundos',
  'status',                 // Recebida | Respondida | Erro
  'erro',
  'encaminhamento_humano'   // Sim | Não
];

var COLUNAS_CONTATOS = [
  'numero',
  'nome',
  'primeiro_contato',
  'ultima_interacao',
  'apresentado'
];

function setupCRM() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  garantirAbaComColunas_(ss, ABA_LOG, COLUNAS_LOG);
  garantirAbaComColunas_(ss, ABA_CONTATOS, COLUNAS_CONTATOS);
  montarDashboard_(ss);
  Logger.log('Setup do CRM concluído. Abas: %s, %s, %s', ABA_LOG, ABA_CONTATOS, ABA_DASHBOARD);
}

/**
 * Garante que a aba exista e contenha todos os cabeçalhos esperados.
 * Cabeçalhos que faltam são acrescentados à direita; nada é removido nem
 * reordenado (o node Google Sheets do n8n localiza colunas pelo nome).
 */
function garantirAbaComColunas_(ss, nomeAba, colunas) {
  var aba = ss.getSheetByName(nomeAba);
  if (!aba) {
    aba = ss.insertSheet(nomeAba);
    Logger.log('Aba criada: %s', nomeAba);
  }

  var ultimaColuna = Math.max(aba.getLastColumn(), 1);
  var cabecalhosAtuais = aba.getRange(1, 1, 1, ultimaColuna).getValues()[0]
    .map(function (v) { return String(v).trim(); })
    .filter(function (v) { return v !== ''; });

  var faltantes = colunas.filter(function (c) {
    return cabecalhosAtuais.indexOf(c) === -1;
  });

  if (cabecalhosAtuais.length === 0) {
    aba.getRange(1, 1, 1, colunas.length).setValues([colunas]);
    Logger.log('%s: cabeçalhos criados (%s colunas).', nomeAba, colunas.length);
  } else if (faltantes.length > 0) {
    aba.getRange(1, cabecalhosAtuais.length + 1, 1, faltantes.length).setValues([faltantes]);
    Logger.log('%s: colunas adicionadas: %s', nomeAba, faltantes.join(', '));
  } else {
    Logger.log('%s: todas as colunas já existem.', nomeAba);
  }

  aba.setFrozenRows(1);
  aba.getRange(1, 1, 1, Math.max(aba.getLastColumn(), 1))
    .setFontWeight('bold')
    .setBackground('#1a3c6e')
    .setFontColor('#ffffff');
}

/** Letra da coluna (A, B, ..., AA) de um cabeçalho na aba LOG_ATENDIMENTOS. */
function letraColuna_(aba, nomeCabecalho) {
  var cabecalhos = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0]
    .map(function (v) { return String(v).trim(); });
  var idx = cabecalhos.indexOf(nomeCabecalho);
  if (idx === -1) throw new Error('Cabeçalho não encontrado em ' + aba.getName() + ': ' + nomeCabecalho);
  var n = idx + 1, letra = '';
  while (n > 0) {
    var resto = (n - 1) % 26;
    letra = String.fromCharCode(65 + resto) + letra;
    n = Math.floor((n - 1) / 26);
  }
  return letra;
}

function montarDashboard_(ss) {
  var log = ss.getSheetByName(ABA_LOG);
  var dash = ss.getSheetByName(ABA_DASHBOARD);
  if (!dash) dash = ss.insertSheet(ABA_DASHBOARD);
  dash.clear();

  var id = letraColuna_(log, 'id_mensagem');
  var dataHora = letraColuna_(log, 'data_hora');
  var status = letraColuna_(log, 'status');
  var categoria = letraColuna_(log, 'categoria_identificada');
  var tempo = letraColuna_(log, 'tempo_resposta_segundos');
  var humano = letraColuna_(log, 'encaminhamento_humano');
  var numero = letraColuna_(log, 'numero_usuario');

  function faixa(letra) { return "'" + ABA_LOG + "'!" + letra + '2:' + letra; }

  var linhas = [
    ['📊 DASHBOARD CRM - Atendimento WhatsApp CECAPE', ''],
    ['Atualizado automaticamente a partir da aba ' + ABA_LOG, ''],
    ['', ''],
    ['Total de mensagens registradas', '=COUNTA(' + faixa(id) + ')'],
    // "Respondid*" cobre "Respondida" (v3.5) e "Respondido" (registros antigos v3.4)
    ['Respondidas', '=COUNTIF(' + faixa(status) + ',"Respondid*")'],
    ['Pendentes (recebidas sem resposta)', '=COUNTIF(' + faixa(status) + ',"Recebida")'],
    ['Com erro (verificar!)', '=COUNTIF(' + faixa(status) + ',"Erro")'],
    ['Encaminhadas para atendimento humano', '=COUNTIF(' + faixa(humano) + ',"Sim")'],
    ['Contatos únicos atendidos', '=SUMPRODUCT((COUNTIF(' + faixa(numero) + ',' + faixa(numero) + ')>0)*1/COUNTIF(' + faixa(numero) + ',' + faixa(numero) + '&""))'],
    ['Tempo médio de resposta (segundos)', '=IFERROR(ROUND(AVERAGE(ARRAYFORMULA(IFERROR(VALUE(' + faixa(tempo) + ')))),1),"-")'],
    ['Mensagens hoje', '=COUNTIF(' + faixa(dataHora) + ',TEXT(TODAY(),"dd/mm/yyyy")&"*")'],
    ['', ''],
    ['Top categorias', ''],
    ['', '']
  ];

  for (var i = 0; i < linhas.length; i++) {
    dash.getRange(i + 1, 1).setValue(linhas[i][0]);
    var valor = linhas[i][1];
    if (valor) dash.getRange(i + 1, 2).setFormula(valor);
  }

  // Tabela de categorias (a partir da linha 15)
  dash.getRange(15, 1).setFormula(
    '=IFERROR(QUERY({' + faixa(categoria) + ',' + faixa(id) + '},' +
    '"select Col1, count(Col2) where Col1 <> \'\' group by Col1 order by count(Col2) desc limit 10 ' +
    'label Col1 \'Categoria\', count(Col2) \'Mensagens\'"),"(sem dados ainda)")'
  );

  dash.getRange('A1').setFontSize(14).setFontWeight('bold');
  dash.getRange('A2').setFontStyle('italic').setFontColor('#666666');
  dash.getRange('A4:A13').setFontWeight('bold');
  dash.getRange('A13').setFontSize(12);
  dash.setColumnWidth(1, 320);
  dash.setColumnWidth(2, 160);
  Logger.log('Dashboard montado/atualizado: %s', ABA_DASHBOARD);
}
