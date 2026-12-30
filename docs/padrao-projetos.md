# Padrão de referência para Joga Junto e Viaja Junto

Esta referência registra o que os dois projetos compartilham e o que é específico do Viaja Junto. Ela não modifica o Joga Junto.

## Estrutura

| Área | Referência | Viaja Junto |
|---|---|---|
| Interface | Next.js 14, React 18, TypeScript estrito, Tailwind e componentes Shadcn | LoginScreen, AppHeader, Navigation, SummaryCards, EntryFields e QuotaFields |
| Conta | Firebase Auth com Google e e-mail | Perfil, verificação, saída, recuperação de senha e acesso anônimo por link de leitura |
| Dados | Firestore com assinaturas por conta | useEventList acompanha os eventos, useEvents coordena seleção e link. A transação verifica a revisão antes de gravar. |
| Preferência | Última seleção por UID no navegador | O evento é lembrado por conta. O grupo é lembrado por evento, separando o acesso com conta do acesso por link. Ao perder acesso ao evento, o app seleciona outro permitido. |
| Instalação | Manifesto standalone, ícones PNG e metadados Apple | Raiz sem chave de leitura, ícones de 180, 192 e 512 px e botão de instalação |
| Distribuição | Exportação estática e ZIP com index.html na raiz | HostGator, com login Google em https://viajajunto.devb.com.br/ |
| Versão | package.json | Visível no login e no menu. O nome do ZIP inclui data e hora. |

O Viaja Junto exige Node 24, usa ES2022 para o rateio inteiro e mantém verificação de tipos no build. O desenvolvimento usa a porta 3088 para coexistir com o Joga Junto. Não copie chaves, regras, nomes de pacote ou certificados Android do outro projeto. Asset Links requer um aplicativo Android próprio e seu certificado de assinatura. A instalação pelo navegador independe desse arquivo.

## Roteiro antes de cada publicação

1. No Git Bash, execute ./run.sh --emulators e npm run dev em terminais separados. Use duas contas de teste. Altere uma despesa, confira a atualização na outra sessão e remova o acesso. Reabra a página para conferir a seleção. Teste o link sem login e sua revogação.
2. Execute ./run.sh --check para tipos e testes locais. Execute npm run test:firebase para regras, autenticação, atualização e conflitos com os emuladores isolados.
3. Execute ./run.sh --release para gerar o pacote sem abrir o navegador ou ./run.sh para abrir a prévia. Use npm run check:release para repetir a conferência da pasta out. O empacotador valida o manifesto, os ícones, o projeto de produção, o login e os recursos referenciados no HTML. Testes de servidor e ZIP usam diretórios temporários.
4. Se as regras mudaram, ./run.sh --deploy-check simula a publicação e gera backups. ./run.sh --deploy publica as regras após testes e backup. A publicação do site é separada e manual.
5. Confira o backup com ./run.sh --verify-backup PASTA. Simule a restauração com ./run.sh --restore-backup PASTA. Consulte static-release-hostgator.md antes de confirmar gravações.
6. Na hospedagem, confira a versão sem www, login Google, primeiro evento, menu, ajuda, atalhos, links e instalação no celular. Verifique a resposta pública de /manifest.json e dos ícones. Não inclua backups no ZIP.

## Identidade

Use marca/guia.md e o pacote marca/kit-viaja-junto.zip. Para atualizar o kit, execute node scripts/brand-kit.cjs. Os arquivos para hospedagem ficam em public.
