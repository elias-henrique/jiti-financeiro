# Jiti Financeiro

Aplicativo pessoal para controlar trabalhos pagos por diária (garçom, diarista, freelancer… você cadastra), rendas periódicas e outras rendas, a agenda de diárias, as despesas, a reserva de emergência e os investimentos.

- Funciona **offline**, sem login, sem nuvem e sem APIs.
- Os dados ficam **só no aparelho** (banco local IndexedDB).
- Não usa nenhuma biblioteca externa: é HTML, CSS e JavaScript puro, por isso é leve e abre rápido.
- É instalável na tela inicial do celular (PWA) e abre em tela cheia, como um app.

## Como usar no celular

O app precisa ser aberto uma vez por um endereço `https://` (ou `localhost`). Depois de instalado, funciona sem internet.

1. Publique a pasta num hospedeiro de arquivos estáticos gratuito, por exemplo o **GitHub Pages** (repositório → Settings → Pages). Esse serviço só entrega os arquivos do app. Seus dados financeiros **não** vão para lá: ficam no celular.
2. No celular, abra o endereço no **Chrome**.
3. No menu ⋮, toque em **Instalar app** (ou **Adicionar à tela inicial**).

Para gerar um APK de verdade, use o **PWABuilder** (pwabuilder.com) com o endereço publicado. Ele empacota o mesmo app.

## Como rodar no computador

```bash
python -m http.server 8080
```

Depois abra http://localhost:8080.

## Backup

Em **Mais → Configurações e backup**:

- **Exportar** baixa um arquivo `.json` com todos os dados.
- **Compartilhar** envia o arquivo, por exemplo para o Drive ou o WhatsApp.
- **Restaurar** substitui os dados atuais pelos de um arquivo de backup.

Faça backups com frequência: se você limpar os dados do navegador ou trocar de celular, os dados se perdem sem um backup.

## Estrutura

```
index.html, manifest.webmanifest, sw.js   app, instalação e cache offline
css/app.css                               tema escuro
js/db.js        banco local (tabelas no IndexedDB)
js/store.js     dados em memória + gravação em transação + registro de alterações
js/finance.js   todas as regras e cálculos (saldos, distribuição, festas, recorrência, previsão)
js/ui.js        componentes (folhas, confirmação, campos, ícones)
js/charts.js    gráficos em SVG
js/views/*.js   telas (início, agenda, festa, ganhos, despesas, reserva, investimentos…)
tests/          testes automatizados (abrir em um navegador com perfil limpo)
```

### Tabelas

| Tabela | Conteúdo |
|---|---|
| `settings` | saldo inicial, metas, data do último backup |
| `sources` | fontes de renda: atividades **por diária** (nome + diária padrão, aparecem na agenda), periódicas e outras |
| `events` | diárias da agenda: atividade, data, horário, local, diária, extras, status |
| `incomes` | ganhos recebidos ou previstos; os pagamentos de diárias guardam o `eventId` |
| `allocations` | categorias de distribuição (percentual e destino) |
| `expenses` | cadastro das despesas e da recorrência |
| `bills` | vencimentos gerados a partir das despesas (pendente ou paga) |
| `moves` | depósitos, retiradas, aportes, resgates e rendimentos |
| `investments` | investimentos cadastrados |
| `audit` | registro de alterações |

### Regras principais

- **Saldo disponível** = saldo inicial + recebimentos efetivados − valores separados − despesas pagas ± movimentações. Valores previstos e pendentes nunca entram.
- **Atividades por diária**: cada uma tem nome e diária padrão próprios, definidos por quem usa o app. Uma nova diária na agenda já vem com o valor padrão da atividade escolhida.
- **Diárias da agenda**: cada pagamento vira **um** lançamento de ganho ligado à diária. A situação (pendente, parcial ou pago) e o restante são calculados a partir desses lançamentos, então nada é contado duas vezes.
- **Distribuição**: é calculada uma única vez, quando o dinheiro é recebido, e fica gravada no próprio lançamento. Se você editar um recebimento antigo, ele mantém os percentuais da época. A soma das categorias ativas nunca passa de 100%.
- **Despesas recorrentes**: o app gera as cobranças até o fim do mês seguinte, com uma identificação única por despesa e data. Assim não há duplicatas, e uma cobrança excluída não volta.

### Ao publicar uma atualização

Aumente `VERSION` em `sw.js`. Os celulares baixam a versão nova e o app recarrega sozinho uma vez.
