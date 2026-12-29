# Execução e versão

Use Node 24 e npm ci. Com Firebase CLI e Java 21 disponíveis, abra dois terminais Git Bash e execute ./run.sh --emulators e ./run.sh. A cópia de testes em backups/emulador é restaurada ao iniciar. Encerre com Ctrl+C para exportar.

Execute ./run.sh --check e depois npm run test:firebase com os emuladores ativos. O comando ./run.sh --release gera em releases um ZIP do servidor Node e dos arquivos públicos. Forneça a configuração web durante o build e a identidade do servidor no ambiente de execução. Não inclua credenciais no pacote.

A API /api depende do Firebase Admin SDK. Uma hospedagem exclusivamente estática não executa este pacote. Use node server.js no diretório extraído com PORT e HOSTNAME adequados e HTTPS no proxy.
