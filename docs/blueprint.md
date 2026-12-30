# Viaja Junto 1.0.0

A branch principal é `main`. O desenvolvimento desta versão acontece em `release/v1.0.0`. Antes da integração, revise o diff, os testes e o pacote estático.

## Arquitetura

- `src/app` monta o layout e exporta a página estática.
- `src/components` contém o cabeçalho, o painel, os indicadores financeiros e os componentes Shadcn em `ui`.
- `src/contexts/AppContext.tsx` acompanha a sessão do Firebase Authentication. Oferece Google, e-mail e senha, confirmação de endereço e recuperação de senha.
- `src/firebase` inicializa o SDK web. O arquivo events.ts faz consultas e transações no Firestore.
- `src/hooks/useEvents.ts` carrega os eventos, observa o link compartilhado e trata o vencimento.
- `src/lib` reúne tipos, validações do cliente e rateio em centavos.
- `firestore.rules` controla leitura e escrita independentemente da interface.
- `scripts` contém o servidor local, o empacotamento, a validação de regras, o backup e a restauração.

## Dados e acesso

Em viajaJuntoEvents, cada documento representa uma viagem, festa ou encontro. Inclui o proprietário, membros, permissões e a revisão do evento. As consultas usam a lista de membros. Uma transação descarta alterações baseadas em uma revisão antiga. Os editores podem alterar os dados financeiros. Somente o proprietário pode alterar membros e compartilhamento.

O primeiro login com e-mail verificado cadastra a correspondência entre endereço e UID em viajaJuntoProfiles. Um usuário verificado pode consultar um endereço exato para conceder acesso. A listagem de perfis é bloqueada. Para receber convites, contas antigas devem entrar uma vez na versão estática.

Cada link de leitura tem um token aleatório e um documento em viajaJuntoLinks com os dados financeiros do evento. O espelho não contém a lista de acessos nem os e-mails dos usuários. Uma edição atualiza os dois documentos na mesma transação. As regras conferem o token ativo, o horário do servidor e o prazo de 7 ou 30 dias. Revogar ou renovar remove o link anterior. A revogação impede novas leituras e não apaga cópias já obtidas.

O campo opcional `phase` assume `open` quando ausente. Em `settling`, a interface permite registrar novos acertos. Em `closed`, os dados financeiros ficam em consulta. O proprietário controla as transições. O campo opcional `criterion` da categoria descreve a divisão. Apenas os pesos em `weights` determinam a participação.

## Cálculo

Uma categoria pode excluir participantes com peso zero. As frações de cada categoria são somadas antes de distribuir os centavos pelas maiores partes fracionárias. Empates seguem a ordem de cadastro. Os acertos transferem saldo sem aumentar a despesa. Para cada grupo, `saldo = despesas pagas + acertos enviados − acertos recebidos − parte nas despesas`. O detalhamento reparte os centavos do grupo entre categorias e depois entre lançamentos. Os filtros do extrato preservam os índices originais e somam somente as linhas visíveis.

O tamanho de cada documento está sujeito aos limites do Firestore. O cliente verifica os campos e valores. As regras validam a estrutura principal, papéis, revisões e integridade do compartilhamento. A validação detalhada de cada linha das listas ocorre no cliente.
