# Viaja Junto

![Marca do Viaja Junto](public/viaja-junto-marinho.png)

Aplicativo para dividir despesas de viagens, festas e encontros. Next.js exporta o site estático para a HostGator. A interface usa React, TypeScript, Tailwind e Shadcn/UI. O SDK web conecta os usuários diretamente ao Firebase Authentication e ao Cloud Firestore.

## Uso

Entre com Google ou crie uma conta com e-mail e senha. Confirme o endereço antes de abrir seus eventos. Em Novo evento, escolha um nome. Cadastre pessoas, casais ou famílias na aba Divisão. Cada grupo financeiro pode existir sem conta no aplicativo.

As categorias têm nome, cor, ícone e cotas próprias. Use zero para excluir um participante de uma categoria. Alterações recalculam todo o evento. Só é possível excluir categorias sem lançamentos associados.

O rateio distribui os centavos restantes pelas maiores frações, com desempate pela ordem de cadastro. Aluguel segue a mesma regra das demais despesas. Acertos registram transferências entre participantes sem aumentar o total.

O proprietário concede acesso pelo e-mail cadastrado. Editores gerenciam participantes, categorias e lançamentos. Leitores consultam os dados. Apenas o proprietário gera ou revoga links anônimos de leitura com validade de 7 ou 30 dias. As mudanças aparecem em tempo real.

## Painel e compartilhamento

O evento é selecionado no topo. No celular, a barra inferior abre Resumo, Extrato, Divisão e Acertos. O botão central permite lançar despesas para quem pode editar. No menu ficam categorias, novos eventos e, para o proprietário, permissões e compartilhamento.

Escolha uma pessoa, casal ou família no Resumo para ver o saldo parcial e abrir a conta em “Como chegamos a esse valor?”. Toque na categoria para conferir as cotas. O critério opcional descreve a divisão, sem preencher as cotas. No Extrato, filtre por pagamento, acerto ou categoria e toque no registro para ver sua parte. Em Acertos, alterne entre seus acertos e os de todos. O navegador lembra a seleção por evento. O link individual tem prioridade sobre a seleção anterior. É um filtro, e todos com o link podem consultar o evento completo.

Em Compartilhar, a lista padrão prepara uma mensagem para WhatsApp com links individuais e um resumo geral. Valores são opcionais e retratam o momento do envio. Para listas extensas, use Copiar mensagem. As três modalidades compartilham a mesma validade. Alternar entre elas mantém os links ativos. Renovar ou revogar invalida todos os links anteriores.

## Desenvolvimento local

Com Node 24, Java 21 e Git Bash, copie .env.example para .env.development.local. Execute `./run.sh --emulators` e, em outro terminal, `npm run dev`. Abra http://127.0.0.1:3088. O login Google é simulado e os links de verificação aparecem no terminal do emulador.

Use `npm run check` e `npm run test:firebase` para verificar tipos, rateio, segurança e integração. Para testar o pacote estático com a configuração de produção, use `./run.sh`. A prévia estática usa a porta 3000. Os dados de testes ficam isolados em backups/emulador.

## Publicação e manutenção

Consulte [arquitetura e acesso](docs/blueprint.md) e [execução, backups e publicação na HostGator](docs/static-release-hostgator.md). O ZIP estático fica em releases. O script de publicação das regras não envia o site à hospedagem.

## Identidade

A [marca vetorial](marca/viaja-junto.svg) representa dois viajantes, montanhas e uma estrada. Os arquivos para o navegador ficam em public e src/app/icon.svg.

## Manutenção

Consulte o [padrão dos projetos e roteiro de publicação](docs/padrao-projetos.md) e o [guia da marca](marca/guia.md). O menu reúne perfil, instalação, ajuda e versão. O evento selecionado é lembrado por conta neste navegador.

## Status e acertos

No Resumo, o proprietário usa **Alterar status**. Eventos anteriores começam em **Em andamento**, com saldo parcial. Em **Em acerto**, proprietário e editores podem registrar novas transferências em Acertos. Para corrigir dados, reabra em **Em andamento**. A interface libera **Finalizado** quando não restam transferências pendentes. Contas finalizadas são de consulta até a reabertura. Permissões e links continuam sob controle do proprietário.

No painel individual, abra cada categoria para conferir a sua parte. O total geral fica em Informações do evento. A busca aceita nomes sem acentos. O demonstrativo arredonda os centavos para fechar com o valor atribuído ao participante.

Publique as regras de firestore.rules antes de distribuir a versão com status.

## Categorias por evento

Na criação ou em **Menu → Categorias**, marque apenas o que será usado. Na lista de categorias, a alteração é salva automaticamente. Proprietários e editores podem alterar essa lista em eventos em andamento. A seleção não muda outras viagens. Desativar oculta a categoria dos novos lançamentos e das cotas, sem remover despesas antigas. Grupos novos começam com cota zero nas categorias desativadas que já têm gastos. Reative para ajustar.
