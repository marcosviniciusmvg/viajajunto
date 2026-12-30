# Versão estática para HostGator

Use Node.js 24, npm e Git Bash. Os testes de regras exigem Java 21. O script procura o Java na variável JAVA_HOME e em .cache/firebase-testing-jdk. A CLI do Firebase fica em .cache/firebase-testing.

## Configuração

Para desenvolvimento, copie .env.example para .env.development.local. Inicie `./run.sh --emulators` e, em outro terminal, `npm run dev`. O app local usa http://127.0.0.1:3088. Os emuladores de autenticação e banco usam as portas 9388 e 8388. O encerramento normal por Ctrl+C exporta os dados para backups/emulador. A inicialização importa a cópia quando disponível.

Para produção, configure .env.production.local com NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false e os quatro valores web NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_APP_ID e NEXT_PUBLIC_FIREBASE_API_KEY da aplicação Viaja Junto. Confira o projeto em .firebaserc. O build incorpora as configurações web. Mantenha credenciais administrativas fora de qualquer variável NEXT_PUBLIC.

## Comandos

| Comando | Resultado |
| --- | --- |
| `./run.sh` | Prepara dependências, compila, gera o ZIP e abre a prévia em localhost:3000 |
| `./run.sh --no-open --port 3100` | Usa outra porta sem abrir o navegador |
| `./run.sh --install` ou `--skip-install` | Reinstala ou reutiliza dependências |
| `./run.sh --check` | Verifica tipos e executa os testes locais, incluindo rateio e documentação |
| `./run.sh --release` | Testa e empacota sem iniciar servidor |
| `npm run test:firebase` | Testa regras e SDK nas portas 8391 e 9391, em projeto descartável |
| `./run.sh --deploy-check` | Testa, gera o ZIP e salva dados e regras atuais sem publicar alterações |
| `./run.sh --deploy` | Executa as verificações e publica as regras após o backup |
| `./run.sh --verify-backup PASTA` | Valida o backup local de dados |
| `./run.sh --restore-backup PASTA` | Simula a restauração |
| `./run.sh --restore-backup PASTA --confirm-restore ID_DO_PROJETO` | Salva outra cópia antes de restaurar e verifica o resultado |

As operações no Firebase real exigem login na CLI com acesso ao projeto. Os scripts guardam os backups em backups/firestore. A restauração de dados preserva documentos extras. O backup não inclui senhas do Firebase Authentication.

A prévia estática pode usar o Firebase de produção mesmo em localhost. Use os emuladores no desenvolvimento com dados fictícios. O endereço de referência para login é https://viajajunto.devb.com.br/ sem www. Trate o endereço com www como um domínio distinto.

## Publicação

1. Confirme o domínio HTTPS da hospedagem em Firebase Authentication > Domínios autorizados.
2. Para atualizar apenas o site, execute `./run.sh --release`. Se houver alteração nas regras, valide com `./run.sh --deploy-check` e publique com `./run.sh --deploy` quando autorizado. Confira a compatibilidade das regras antes de enviar o site.
3. Abra o arquivo viaja-junto-v1.0.0-DATA_HORA.zip em releases e confira index.html na raiz.
4. Salve uma cópia da instalação anterior. Extraia somente o ZIP estático na raiz do domínio ou subdomínio, incluindo _next e os arquivos de marca.
5. Verifique login, criação de evento e acesso em janela anônima. Teste a revogação de um link.

O comando de deploy publica as regras do Firestore. O envio dos arquivos à HostGator é manual.
