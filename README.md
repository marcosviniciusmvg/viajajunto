# Viaja Junto

![Marca do Viaja Junto](public/viaja-junto-marinho.png)

Aplicativo de divisão de despesas para viagens, festas e encontros. A interface usa Next.js, React, TypeScript e Tailwind CSS. O Firebase Authentication cuida da identidade. A API do Next.js valida o token e controla o acesso ao Cloud Firestore pelo Firebase Admin SDK.

## Uso

Entre com Google ou crie uma conta com e-mail e senha. Confirme o endereço antes de abrir seus eventos. Em Novo evento, escolha um nome. Cadastre pessoas, casais ou famílias na aba Cotas. Cada grupo financeiro pode existir sem conta no aplicativo.

As categorias têm nome, cor, ícone e cotas próprias. Use zero para excluir um participante de uma categoria. Alterações recalculam todo o evento. Só é possível excluir categorias sem lançamentos associados.

O rateio distribui os centavos restantes pelas maiores frações, com desempate pela ordem de cadastro. Aluguel segue a mesma regra das demais despesas. Acertos registram transferências entre participantes sem aumentar o total.

O proprietário concede acesso pelo e-mail cadastrado. Editores gerenciam participantes, categorias e lançamentos. Leitores consultam os dados. Apenas o proprietário gera ou revoga links anônimos de leitura com validade de 7 ou 30 dias. Emitir outro link invalida o anterior. Atualize a página para buscar alterações de outros participantes.

## Desenvolvimento local

Use Node.js 24, Java 21 e Firebase CLI. Instale as dependências com `npm ci` e copie `.env.example` para `.env.development.local`. Inicie cada processo em um terminal na raiz do projeto.

```sh
firebase emulators:start --only auth,firestore --project demo-viaja-junto
```

```sh
npm run dev
```

Abra http://127.0.0.1:3088. No ambiente de teste, o login Google é simulado e o emulador de autenticação imprime os links de verificação no terminal. Os dados locais são temporários. Para persistir testes entre sessões, use os parâmetros de importação e exportação da CLI.

Execute `npm test` para o rateio e `npm run typecheck` para os tipos. Com os dois processos locais ativos, `node tests/firebase.cjs` testa contas descartáveis, papéis, gravação e compartilhamento.

## Produção

O projeto Firebase e o aplicativo web se chamam Viaja Junto. O ID imutável consta em `.firebaserc`. O banco padrão fica em São Paulo. Os provedores Google e e-mail/senha estão habilitados. As regras bloqueiam acesso direto por clientes. Todas as operações passam por `src/app/api/route.ts`.

Defina as quatro variáveis públicas de configuração da aplicação web com os dados do console Firebase no ambiente de build. Configure `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false` e deixe ausentes as duas variáveis de endereço dos emuladores. A configuração web desta máquina fica em `.env.production.local`, fora do Git.

Para o servidor, use Application Default Credentials com acesso ao Firestore e leitura dos usuários do Firebase Authentication. Prefira uma identidade do ambiente de hospedagem. Não inclua chaves privadas no repositório. Cadastre o domínio HTTPS em Authentication, execute `npm run build` e `npm start` atrás de um proxy local. Links de 127.0.0.1 só funcionam na própria máquina.

## Identidade

A marca usa a tipografia vetorial e as três pessoas do Joga Junto com uma bússola central. Os arquivos em public incluem a assinatura vetorial, o PNG transparente, a versão sobre fundo azul-marinho e o ícone de 512 pixels. O navegador usa src/app/icon.svg.

## Repositório

[Arquitetura e fluxo Git](docs/blueprint.md) · [Execução e pacote de versão](docs/release.md) · [Marca](marca/)
