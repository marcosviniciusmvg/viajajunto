# Viaja Junto

![Marca do Viaja Junto](public/viaja-junto-marinho.png)

Aplicativo para dividir despesas de viagens, festas e encontros. Next.js exporta o site estático para a HostGator. A interface usa React, TypeScript, Tailwind e Shadcn/UI. O SDK web conecta os usuários diretamente ao Firebase Authentication e ao Cloud Firestore.

## Uso

Entre com Google ou crie uma conta com e-mail e senha. Confirme o endereço antes de abrir seus eventos. Em Novo evento, escolha um nome. Cadastre pessoas, casais ou famílias na aba Cotas. Cada grupo financeiro pode existir sem conta no aplicativo.

As categorias têm nome, cor, ícone e cotas próprias. Use zero para excluir um participante de uma categoria. Alterações recalculam todo o evento. Só é possível excluir categorias sem lançamentos associados.

O rateio distribui os centavos restantes pelas maiores frações, com desempate pela ordem de cadastro. Aluguel segue a mesma regra das demais despesas. Acertos registram transferências entre participantes sem aumentar o total.

O proprietário concede acesso pelo e-mail cadastrado. Editores gerenciam participantes, categorias e lançamentos. Leitores consultam os dados. Apenas o proprietário gera ou revoga links anônimos de leitura com validade de 7 ou 30 dias. Emitir outro link invalida o anterior. Atualize a página para buscar alterações de outros participantes.

## Desenvolvimento local

Com Node 24, Java 21 e Git Bash, copie .env.example para .env.development.local. Execute `./run.sh --emulators` e, em outro terminal, `npm run dev`. Abra http://127.0.0.1:3088. O login Google é simulado e os links de verificação aparecem no terminal do emulador.

Use `npm run check` e `npm run test:firebase` para verificar tipos, rateio, segurança e integração. Para testar o pacote estático com a configuração de produção, use `./run.sh`. A prévia estática usa a porta 3000. Os dados de testes ficam isolados em backups/emulador.

## Publicação e manutenção

Consulte [arquitetura e acesso](docs/blueprint.md) e [execução, backups e publicação na HostGator](docs/static-release-hostgator.md). O ZIP estático fica em releases. O script de publicação das regras não envia o site à hospedagem.

## Identidade

A [marca vetorial](marca/viaja-junto.svg) combina as três pessoas do Joga Junto com uma bússola central. Os arquivos para o navegador ficam em public e src/app/icon.svg.

## Manutenção

Consulte o [padrão dos projetos e roteiro de publicação](docs/padrao-projetos.md) e o [guia da marca](marca/guia.md). O menu reúne perfil, instalação, ajuda e versão. O evento selecionado é lembrado por conta neste navegador.
