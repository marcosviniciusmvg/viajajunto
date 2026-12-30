# Viaja Junto

![Marca do Viaja Junto](public/viaja-junto-marinho.png)

Aplicativo para dividir despesas de viagens, festas e encontros. Next.js exporta o site estático para a HostGator. A interface usa React, TypeScript, Tailwind e Shadcn/UI. O SDK web conecta os usuários diretamente ao Firebase Authentication e ao Cloud Firestore.

## Recebi um link. O que faço?

1. Abra o link e escolha sua pessoa, casal ou família. Se o nome já aparecer em **Visualizando**, confira se é o seu. Você pode trocar de grupo sem fazer login.
2. Em **Resumo**, confira quanto falta pagar ou receber. Enquanto o evento estiver em andamento, o valor pode mudar. Aguarde o fechamento das despesas antes de pagar.
3. Abra **Como chegamos a esse valor?** para ver a conta. Em **Composição da minha parte**, toque numa categoria para conferir as cotas. O total da viagem fica em **Informações do evento**.
4. Em **Extrato**, procure pela descrição ou pelo nome. Use **Eu paguei** para ver despesas que seu grupo pagou e **Meus acertos** para ver transferências enviadas e recebidas. Toque no registro para ver os detalhes.
5. Em **Acertos**, confira quem paga a quem. O aplicativo sugere transferências para reduzir o número de pagamentos. Por isso, você pode acertar com alguém que pagou outra despesa. Faça a transferência fora do aplicativo e avise quem organiza o evento para registrá-la.

O link é de consulta. O navegador lembra o grupo por evento quando o armazenamento local está disponível. Um link individual abre o grupo indicado, mas **qualquer pessoa com o link pode consultar os demais grupos**. Compartilhe apenas com quem pode ver o evento inteiro.

## Relatório geral

Abra o relatório pelo menu ou pelo total do evento no Resumo. A tabela inclui categorias com despesas, mesmo se desativadas depois. Toque no nome para conferir cotas, parte e pagamento direto. A tabela inicial mostra todos os grupos, independentemente da seleção no painel. Ative **Mostrar cotas** para vê-las junto aos valores. O saldo de cada grupo soma o que pagou diretamente e os acertos líquidos (enviados menos recebidos) e desconta sua parte nas despesas. Acertos entre os grupos somam zero.

No seletor de eventos, escolha **＋ Novo evento** para criar outro. No menu, toque em **Ajuda** para abrir as perguntas frequentes. Toque fora do menu para fechá-lo.

## Entenda o cálculo

**Minha parte** é o que cabe ao grupo na divisão. Ao abrir uma categoria, você também vê o que pagou diretamente, mesmo que tenha ficado de fora da divisão. Os acertos já entram no saldo e não reduzem a parte atribuída à categoria.

Por exemplo, uma casa de R$ 900,00 foi dividida em três cotas. Um casal com duas cotas fica com R$ 600,00. Se já pagou R$ 400,00 da casa e enviou R$ 50,00 em um acerto, ainda deve **R$ 150,00**. A casa continua custando R$ 900,00.

O saldo soma despesas pagas e acertos enviados e desconta acertos recebidos e a parte do grupo. Saldo positivo significa que o grupo recebe. Saldo negativo indica quanto falta pagar. O rateio compensa diferenças de centavos para fechar o total.

## Vou organizar um evento

Entre com Google ou use e-mail e senha. Confirme o e-mail para abrir seus eventos. Em **Novo evento**, escolha o nome e as categorias. Troque de evento pelo topo da tela.

- **Divisão** — cadastre pessoas, casais ou famílias. Participar do rateio dispensa uma conta. Use zero para quem não participa de uma despesa, como bebidas. Para cobrar por pessoa e por dia, atribua seis cotas a três pessoas que ficam dois dias. O critério opcional da categoria descreve a regra. Preencha as cotas manualmente, inclusive no aluguel.
- **Extrato** — registre a despesa uma única vez, indicando quem pagou. Para editar ou excluir, toque no registro. Alterar cotas recalcula também as despesas antigas da categoria.
- **Permissões** — o proprietário concede acesso pelo e-mail de quem já entrou com a conta verificada. Editores podem manter os dados financeiros. Leitores só consultam. A seleção de um grupo não concede permissões.
- **Compartilhar** — só o proprietário gera, renova ou revoga o acesso por 7 ou 30 dias.

Em Compartilhar, a lista padrão prepara uma mensagem para WhatsApp com links individuais e um resumo geral. Valores são opcionais e retratam o momento do envio. Para listas extensas, use Copiar mensagem. As três modalidades compartilham a mesma validade. Alternar entre elas mantém os links ativos. Renovar ou revogar invalida todos os links anteriores.

## Categorias por evento

Na criação ou em **Menu → Categorias**, marque apenas o que será usado. Na lista de categorias, a alteração é salva automaticamente. Proprietários e editores podem alterar essa lista em eventos em andamento. A seleção não muda outras viagens. Desativar oculta a categoria dos novos lançamentos e das cotas, sem remover despesas antigas. Grupos novos começam com cota zero nas categorias desativadas que já têm gastos. Reative para ajustar.

## Status e acertos

No Resumo, o proprietário usa **Alterar status**. Eventos anteriores começam em **Em andamento**, com saldo parcial. Em **Em acerto**, proprietário e editores podem registrar novas transferências em Acertos. Para corrigir dados, reabra em **Em andamento**. A interface libera **Finalizado** quando não restam transferências pendentes. Contas finalizadas são de consulta até a reabertura. Permissões e links continuam sob controle do proprietário.

## Desenvolvimento local

Com Node 24, Java 21 e Git Bash, copie .env.example para .env.development.local. Execute `./run.sh --emulators` e, em outro terminal, `npm run dev`. Abra http://127.0.0.1:3088. O login Google é simulado e os links de verificação aparecem no terminal do emulador.

Use `npm run check` e `npm run test:firebase` para verificar tipos, rateio, segurança e integração. Para testar o pacote estático com a configuração de produção, use `./run.sh`. A prévia estática usa a porta 3000. Os dados de testes ficam isolados em backups/emulador.

## Documentação técnica

- [Arquitetura, acesso e cálculo](docs/blueprint.md)
- [Padrão dos projetos e testes antes da publicação](docs/padrao-projetos.md)
- [Versão atual](docs/release.md) e [publicação estática, backups e restauração](docs/static-release-hostgator.md)
- [Guia da marca](marca/guia.md) e [marca vetorial](marca/viaja-junto.svg)
