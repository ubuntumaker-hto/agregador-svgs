<!-- BEGIN UBUNTUMAKER POLICY -->
# Política de desenvolvimento do UbuntuMaker

## Diretrizes gerais

- Priorize tecnologias abertas, gratuitas e de fácil manutenção. Prefira soluções simples e evite complexidade desnecessária.
- Priorize HTML, CSS e JavaScript. Mantenha a compatibilidade com Linux e navegadores modernos.
- Preserve as funcionalidades, a arquitetura e a identidade visual existentes.
- Use português brasileiro nas interfaces e na documentação.

## Procedimento obrigatório

1. Consulte o código, o README e as instruções aplicáveis. Identifique requisitos, dependências, riscos e possíveis regressões antes de alterar arquivos.
2. Implemente em branches independentes de desenvolvimento, a partir da referência acordada. Preserve o trabalho local existente.
3. Faça alterações incrementais, testáveis e reversíveis. Mantenha a rastreabilidade de todas as alterações registrando a referência de partida, o motivo, os arquivos afetados e os resultados da validação.
4. Execute testes funcionais e de regressão com Playwright e Chromium, quando aplicável. Informe explicitamente cada teste não realizado e cada funcionalidade relevante não verificada, com o motivo.
5. Não faça push diretamente em `main`. Obtenha aprovação explícita antes de fazer merge de pull requests ou publicar alterações, inclusive no GitHub Pages.
6. Preserve os repositórios originais da conta `marangoni`. Realize o trabalho somente nos repositórios autorizados da organização `ubuntumaker-hto`.

## Documentação e versionamento

- Mantenha o `README.md` e o `CHANGELOG.md` atualizados conforme o impacto da tarefa. Registre decisões técnicas, dependências, limitações e pendências.
- Adote versionamento semântico (SemVer) e Conventional Commits. Registre mudanças ainda sem versão aprovada na seção `Não publicado` do changelog.
- Obtenha aprovação antes de incrementar versões ou criar releases.

## Relatório de conclusão

- Resumo das alterações e arquivos modificados.
- Testes executados e respectivos resultados.
- Testes não realizados e funcionalidades não verificadas, com o motivo.
- Riscos, limitações e pendências.
- Sugestão de mensagem de commit seguindo Conventional Commits.
- Proposta de atualização de versão, quando aplicável.
<!-- END UBUNTUMAKER POLICY -->

## Instruções específicas

- Importe SVGs, gere pranchas e confira o download ZIP com JSZip.
- No Cloud, inicie com `/workspace/UbuntuMaker-setup/serve agregador-svgs`.
- Execute `python3 -B /workspace/UbuntuMaker-setup/smoke.py agregador-svgs` como teste funcional básico.
