# Viaja Junto 1.0.0

A branch main guarda a base estável. A versão em desenvolvimento fica em release/v1.0.0. Use commits descritivos em português e revise o diff antes da integração.

O cliente React autentica com Firebase e envia o token à API do Next.js. A API valida a identidade e as permissões do evento no Firestore. O link de leitura tem expiração e revogação. O proprietário controla acessos, o editor lança despesas e o leitor consulta.

Em Cotas, cada pessoa, casal ou família pode receber um peso por categoria. Em Categorias, edite todos os participantes juntos. Use zero para excluir alguém. O cálculo acumula frações exatas por participante e distribui os centavos finais pelas maiores frações. O desempate segue a ordem de cadastro.

Os testes usam o projeto demo-viaja-junto. Dados de viagens, contas e fontes de conferência permanecem nas pastas locais ignoradas pelo Git.
